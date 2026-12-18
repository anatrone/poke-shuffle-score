"""Synthetic training images: the slot regions of assembled Gyms as a phone camera sees them.

Each scene lays out a Gym and up to four cards tucked under it on a random table, as in play.
The scene is then "photographed": a random camera pose, so the Gym is a little off the guide
frame, tilted and in perspective; then lighting, shadows, glare, blur, noise and JPEG artefacts.
The regions are cut from the photo at the guide frame's fixed positions, exactly as the app will
cut them, so the models learn to tolerate framing errors and see the neighbouring cards and the
table at the edges.

Two kinds of scene keep the classes balanced. Species scenes pick each region's species uniformly
among that slot's classes. Pokéball scenes pick its Pokéball uniformly first, so the few cards
printed with a rare ball (gold, moon, hisuian) are seen as often as the others.

Writes, under backend/assets/synth/ (not committed, recreated by this script):
  species/<split>/<class index>/<n>.jpg   SPECIES_INPUT² inputs of the species model
  balls/<split>/<class index>/<n>.jpg     BALL_INPUT² inputs of the Pokéball model
  manifest.json                           classes, sizes, seed and counts

Usage: uv run python -m pipeline.synth_dataset [--scenes N] [--seed S] [--preview FILE]
"""

from __future__ import annotations

import argparse
import json
import shutil
import sys
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path

import cv2
import numpy as np

from pipeline import crop_halves, validate_catalog

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "synth"

SPECIES_INPUT = 224
BALL_INPUT = 112
# Working size of a card in the rendered scene. A phone scanning a Gym from ~30 cm sees it
# about this wide on a 720p preview.
CARD_W = 280
CARD_H = round(CARD_W * 870 / 560)
VAL_FRACTION = 0.1
EMPTY_SLOT = 0.15  # chance that a slot has no card
POKEDEX_GYM = 0.03  # chance that the Gym is a face-down card
STACKED = 0.2  # chance that another card peeks out under a slot's card

Rng = np.random.Generator


@dataclass(frozen=True)
class Part:
    """A region the scene shows: the printed copy and its labels."""

    position: str
    species: str
    ball: str
    card: np.ndarray  # the whole card image, resized to CARD_W x CARD_H


@dataclass
class Scene:
    tree: Part
    slots: dict[str, Part | None]
    under: dict[str, Part]  # cards peeking out under a slot's card


class Pool:
    """The printed cards, indexed by slot, species and Pokéball for sampling."""

    def __init__(self, catalog: dict, cards_dir: Path = validate_catalog.CARDS_DIR):
        self.by_species: dict[str, dict[str, list[Part]]] = defaultdict(lambda: defaultdict(list))
        self.by_ball: dict[str, dict[str, list[Part]]] = defaultdict(lambda: defaultdict(list))
        for card in catalog["cards"]:
            image = cv2.resize(
                crop_halves.load(cards_dir / card["image"]), (CARD_W, CARD_H), interpolation=cv2.INTER_AREA
            )
            parts = {"tree": card["tree"]} if card["kind"] == "tree" else card["halves"]
            for position, half in parts.items():
                part = Part(position, half["species"], half.get("ball") or crop_halves.NO_BALL, image)
                self.by_species[position][part.species].append(part)
                self.by_ball[position][part.ball].append(part)
        back = cv2.resize(crop_halves.load(crop_halves.CARD_BACK), (CARD_W, CARD_H), interpolation=cv2.INTER_AREA)
        self.pokedex = Part("tree", crop_halves.POKEDEX, crop_halves.NO_BALL, back)

    def pick(self, rng: Rng, position: str, by_ball: bool) -> Part:
        """A printed copy for a slot: a uniform species (or Pokéball), then one of its copies."""
        groups = (self.by_ball if by_ball else self.by_species)[position]
        keys = sorted(groups)
        copies = groups[keys[rng.integers(len(keys))]]
        return copies[rng.integers(len(copies))]


def sample_scene(rng: Rng, pool: Pool, by_ball: bool) -> Scene:
    tree = pool.pokedex if rng.random() < POKEDEX_GYM else pool.pick(rng, "tree", by_ball)
    slots: dict[str, Part | None] = {}
    under: dict[str, Part] = {}
    for position in ("top", "bottom", "left", "right"):
        if rng.random() < EMPTY_SLOT:
            slots[position] = None
            continue
        slots[position] = pool.pick(rng, position, by_ball)
        if rng.random() < STACKED:
            under[position] = pool.pick(rng, position, False)
    return Scene(tree, slots, under)


# --- rendering ---------------------------------------------------------------------------------

# The scene is laid out on a canvas twice the card size each way, Gym in the middle: the guide
# frame. Slot regions are the half cards around it.
FRAME_W, FRAME_H = 2 * CARD_W, 2 * CARD_H
TREE_X, TREE_Y = CARD_W // 2, CARD_H // 2
REGIONS = {
    "tree": (TREE_X, TREE_Y, CARD_W, CARD_H),
    "top": (TREE_X, TREE_Y - CARD_H // 2, CARD_W, CARD_H // 2),
    "bottom": (TREE_X, TREE_Y + CARD_H, CARD_W, CARD_H // 2),
    "left": (TREE_X - CARD_W // 2, TREE_Y, CARD_W // 2, CARD_H),
    "right": (TREE_X + CARD_W, TREE_Y, CARD_W // 2, CARD_H),
}
# Where each slot's card lies, half of it under the Gym.
CARD_ORIGIN = {
    "top": (TREE_X, TREE_Y - CARD_H // 2),
    # crop_halves.crop keeps the last h // 2 rows (columns) of an odd-sized card.
    "bottom": (TREE_X, TREE_Y + CARD_H // 2),
    "left": (TREE_X - CARD_W // 2, TREE_Y),
    "right": (TREE_X + CARD_W // 2, TREE_Y),
}


def table(rng: Rng, width: int, height: int) -> np.ndarray:
    """A plain, wooden or cloth-like table surface."""
    base = rng.integers(30, 220, size=3).astype(np.float32)
    surface = np.ones((height, width, 3), np.float32) * base
    kind = rng.integers(3)
    if kind == 1:  # wood grain
        y = np.arange(height, dtype=np.float32)[:, None]
        x = np.arange(width, dtype=np.float32)[None, :]
        grain = np.sin(y / rng.uniform(4, 14) + np.sin(x / rng.uniform(40, 120)) * rng.uniform(1, 4))
        surface *= (1 + 0.12 * grain)[..., None]
    elif kind == 2:  # cloth
        noise = rng.normal(0, 1, (height // 4 + 1, width // 4 + 1)).astype(np.float32)
        noise = cv2.resize(noise, (width, height), interpolation=cv2.INTER_LINEAR)
        surface *= (1 + 0.08 * noise)[..., None]
    surface += rng.normal(0, 4, surface.shape).astype(np.float32)
    return np.clip(surface, 0, 255).astype(np.uint8)


def paste(canvas: np.ndarray, card: np.ndarray, x: int, y: int, shadow: bool = True) -> None:
    """Draws a card with its top-left corner at (x, y), clipped to the canvas, with a soft shadow."""
    h, w = card.shape[:2]
    if shadow:
        sx, sy = x + 3, y + 4
        y0, y1, x0, x1 = max(sy, 0), min(sy + h, canvas.shape[0]), max(sx, 0), min(sx + w, canvas.shape[1])
        if y1 > y0 and x1 > x0:
            canvas[y0:y1, x0:x1] = (canvas[y0:y1, x0:x1] * 0.75).astype(np.uint8)
    y0, y1, x0, x1 = max(y, 0), min(y + h, canvas.shape[0]), max(x, 0), min(x + w, canvas.shape[1])
    if y1 > y0 and x1 > x0:
        canvas[y0:y1, x0:x1] = card[y0 - y : y1 - y, x0 - x : x1 - x]


def lay_out(rng: Rng, scene: Scene, margin: int, jitter: bool = True) -> np.ndarray:
    """The scene seen straight from above, with `margin` px of table around the guide frame."""
    canvas = table(rng, FRAME_W + 2 * margin, FRAME_H + 2 * margin)
    for position, part in scene.under.items():
        x, y = CARD_ORIGIN[position]
        dx, dy = rng.integers(-12, 13, size=2)
        paste(canvas, part.card, x + margin + dx, y + margin + dy)
    for position, part in scene.slots.items():
        if part is not None:
            x, y = CARD_ORIGIN[position]
            dx, dy = rng.integers(-4, 5, size=2) if jitter else (0, 0)  # cards are never placed exactly
            paste(canvas, part.card, x + margin + dx, y + margin + dy, shadow=jitter)
    paste(canvas, scene.tree.card, TREE_X + margin, TREE_Y + margin, shadow=jitter)
    return canvas


def camera(rng: Rng, margin: int) -> np.ndarray:
    """Homography from the laid-out scene to the guide frame: the Gym roughly in the guide,
    shifted, scaled, rotated and seen at an angle."""
    src = np.float32([[0, 0], [FRAME_W, 0], [FRAME_W, FRAME_H], [0, FRAME_H]]) + margin
    dst = np.float32([[0, 0], [FRAME_W, 0], [FRAME_W, FRAME_H], [0, FRAME_H]])
    center = dst.mean(axis=0)
    # The guide draws the whole cross of five regions, so the user lines up all of it: errors are
    # a few degrees and percent. Larger ones are left to the next frames of the live preview.
    angle = np.deg2rad(rng.uniform(-4, 4))
    scale = rng.uniform(0.95, 1.05)
    rot = np.array([[np.cos(angle), -np.sin(angle)], [np.sin(angle), np.cos(angle)]]) * scale
    dst = (dst - center) @ rot.T + center
    dst += rng.uniform(-0.05, 0.05, size=2) * CARD_W  # off-centre
    dst += rng.uniform(-0.04, 0.04, size=(4, 2)) * CARD_W  # perspective
    return cv2.getPerspectiveTransform(src, dst.astype(np.float32))


def photograph(rng: Rng, image: np.ndarray) -> np.ndarray:
    """Lighting, colour cast, shadow, glare, blur, noise and compression of a phone photo."""
    img = image.astype(np.float32)
    h, w = img.shape[:2]
    img = img * rng.uniform(0.6, 1.3) + rng.uniform(-30, 30)  # exposure
    img *= rng.uniform(0.85, 1.15, size=3)  # white balance
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    gx, gy = rng.uniform(-1, 1, size=2)
    img *= (1 + 0.25 * (gx * (xx / w - 0.5) + gy * (yy / h - 0.5)))[..., None]  # uneven light
    if rng.random() < 0.3:  # a hand or phone shadow
        cx, cy, r = rng.uniform(0, w), rng.uniform(0, h), rng.uniform(0.2, 0.6) * w
        shade = np.clip(np.hypot(xx - cx, yy - cy) / r, 0, 1)
        img *= (0.55 + 0.45 * shade)[..., None]
    if rng.random() < 0.25:  # glare on the glossy cards
        cx, cy, r = rng.uniform(0, w), rng.uniform(0, h), rng.uniform(0.05, 0.2) * w
        glare = np.exp(-((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * r * r))
        img += (glare * rng.uniform(60, 160))[..., None]
    img = np.clip(img, 0, 255).astype(np.uint8)
    if rng.random() < 0.5:
        k = int(rng.choice([3, 5, 7]))
        img = cv2.GaussianBlur(img, (k, k), 0)
    if rng.random() < 0.3:  # hand shake
        k = int(rng.integers(5, 13))
        kernel = np.zeros((k, k), np.float32)
        kernel[k // 2] = 1
        rot = cv2.getRotationMatrix2D((k / 2 - 0.5, k / 2 - 0.5), rng.uniform(0, 180), 1)
        kernel = cv2.warpAffine(kernel, rot, (k, k))
        img = cv2.filter2D(img, -1, kernel / max(kernel.sum(), 1e-6))
    if rng.random() < 0.4:  # a smaller sensor or digital zoom
        f = rng.uniform(0.4, 0.8)
        small = cv2.resize(img, None, fx=f, fy=f, interpolation=cv2.INTER_AREA)
        img = cv2.resize(small, (w, h), interpolation=cv2.INTER_LINEAR)
    img = np.clip(img.astype(np.float32) + rng.normal(0, rng.uniform(1, 8), img.shape), 0, 255).astype(np.uint8)
    quality = int(rng.integers(35, 95))
    ok, buffer = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, quality])
    return cv2.imdecode(buffer, cv2.IMREAD_COLOR) if ok else img


def render(rng: Rng, scene: Scene, realistic: bool = True) -> np.ndarray:
    """The guide frame (FRAME_W x FRAME_H) of a photo of the scene. With `realistic` off, the
    cards sit exactly in place and nothing is photographed (to check the geometry)."""
    margin = CARD_W // 2
    layout = lay_out(rng, scene, margin, jitter=realistic)
    if not realistic:
        return layout[margin : margin + FRAME_H, margin : margin + FRAME_W]
    frame = cv2.warpPerspective(layout, camera(rng, margin), (FRAME_W, FRAME_H), borderMode=cv2.BORDER_REFLECT)
    return photograph(rng, frame)


def regions(frame: np.ndarray) -> dict[str, np.ndarray]:
    """The five regions the app cuts from the guide frame."""
    return {p: frame[y : y + h, x : x + w] for p, (x, y, w, h) in REGIONS.items()}


def species_input(region: np.ndarray) -> np.ndarray:
    return cv2.resize(region, (SPECIES_INPUT, SPECIES_INPUT), interpolation=cv2.INTER_AREA)


def ball_input(frame: np.ndarray, position: str) -> np.ndarray:
    """The Pokéball patch of a slot, cut from the whole frame as the app does."""
    x, y, w, _ = REGIONS[position]
    bx, by, side = crop_halves.ball_box(x, y, w, CARD_W)
    pad = side
    padded = cv2.copyMakeBorder(frame, pad, pad, pad, pad, cv2.BORDER_REPLICATE)
    patch = padded[by + pad : by + pad + side, bx + pad : bx + pad + side]
    return cv2.resize(patch, (BALL_INPUT, BALL_INPUT), interpolation=cv2.INTER_AREA)


# --- dataset -----------------------------------------------------------------------------------


def samples(rng: Rng, scene: Scene, frame: np.ndarray):
    """(model, class key, input image) for every region of a rendered scene."""
    cut = regions(frame)
    yield "species", f"tree:{scene.tree.species}", species_input(cut["tree"])
    if scene.tree.species != crop_halves.POKEDEX:
        yield "balls", scene.tree.ball, ball_input(frame, "tree")
    for position, part in scene.slots.items():
        if part is None:
            yield "species", crop_halves.EMPTY, species_input(cut[position])
        else:
            yield "species", f"{position}:{part.species}", species_input(cut[position])
            yield "balls", part.ball, ball_input(frame, position)


def generate(scenes: int, seed: int, out: Path, catalog: dict) -> dict:
    rng = np.random.default_rng(seed)
    pool = Pool(catalog)
    classes = {"species": crop_halves.species_classes(catalog), "balls": crop_halves.ball_classes()}
    index = {model: {key: i for i, key in enumerate(keys)} for model, keys in classes.items()}
    if out.exists():
        shutil.rmtree(out)
    counts: dict[str, dict[str, int]] = {m: defaultdict(int) for m in classes}
    n = 0
    for s in range(scenes):
        scene = sample_scene(rng, pool, by_ball=s % 2 == 1)
        split = "val" if rng.random() < VAL_FRACTION else "train"
        for model, key, image in samples(rng, scene, render(rng, scene)):
            folder = out / model / split / f"{index[model][key]:03d}"
            folder.mkdir(parents=True, exist_ok=True)
            cv2.imwrite(str(folder / f"{n:07d}.jpg"), image, [cv2.IMWRITE_JPEG_QUALITY, 92])
            counts[model][split] += 1
            n += 1
    manifest = {
        "version": 1,
        "seed": seed,
        "scenes": scenes,
        "species_input": SPECIES_INPUT,
        "ball_input": BALL_INPUT,
        "classes": classes,
        "counts": {m: dict(c) for m, c in counts.items()},
    }
    out.mkdir(parents=True, exist_ok=True)
    (out / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n")
    return manifest


def preview(path: Path, catalog: dict, seed: int, count: int = 6) -> None:
    """A contact sheet of rendered guide frames, to eyeball the augmentations."""
    rng = np.random.default_rng(seed)
    pool = Pool(catalog)
    frames = [render(rng, sample_scene(rng, pool, by_ball=i % 2 == 1)) for i in range(count)]
    small = [cv2.resize(f, (FRAME_W // 2, FRAME_H // 2), interpolation=cv2.INTER_AREA) for f in frames]
    cv2.imwrite(str(path), np.hstack(small))


def main(argv: list[str] | None = None, out: Path = OUT, catalog: dict | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--scenes", type=int, default=12000)
    parser.add_argument("--seed", type=int, default=1)
    parser.add_argument("--preview", type=Path, help="write a contact sheet of rendered scenes and exit")
    args = parser.parse_args(argv)
    catalog = catalog if catalog is not None else validate_catalog.load()
    if args.preview:
        preview(args.preview, catalog, args.seed)
        print(f"wrote {args.preview}")
        return 0
    manifest = generate(args.scenes, args.seed, out, catalog)
    print(f"wrote {manifest['counts']} to {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
