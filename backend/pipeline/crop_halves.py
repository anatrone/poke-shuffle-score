"""Cut every card scan into the parts the camera sees: the training references of both models.

In play a Gym lies face up and the other cards are tucked under it, so only one half of each
shows: the top half above the Gym, the bottom half below it, the left half to its left and the
right half to its right. The scanner knows which slot a region comes from, and reads it with two
models (docs/recognition.md):

- the species model looks at the whole region (Pokémon or Gym art);
- the Pokéball model looks around the region's top-right corner, where every card prints its ball.
  Copies of a species that differ only in their ball are otherwise pixel-identical.

Writes, under backend/assets/halves/ (not committed, recreated by this script):
  species/<position>/<species>/<card id>.png   every printed copy of each region
  balls/<ball>/<position>-<card id>.png         the ball corner of every region
  labels.json                                   classes in model output order, and the card ids
                                                behind each (position, species, ball)

Usage: uv run python -m pipeline.crop_halves
"""

from __future__ import annotations

import json
import shutil
import sys
from collections.abc import Iterator
from dataclasses import dataclass
from pathlib import Path

import cv2
import numpy as np

from pipeline import validate_catalog

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "halves"
CARD_BACK = ROOT.parent / "docs" / "manual" / "card-back.png"

POSITIONS = ("tree", "top", "bottom", "left", "right")
# Species classes that are not printed species: a face-down card used as a Gym, an empty slot.
POKEDEX = "pokedex"
EMPTY = "empty"
# The Pokéball model's class for cards printed without one (Ginásio Secreto, Mew, Mewtwo).
NO_BALL = "none"
# The ball icon sits in the region's top-right corner: about 90 px wide, its centre 55 px from the
# right edge and 45 px from the top, on a 560 px wide card. In card widths:
BALL_CENTER = (55 / 560, 45 / 560)  # from the region's top-right corner, leftwards and down
# The patch is a square around that centre, half a card wide (three times the icon), so the icon
# stays inside when the card is off the guide frame; the model finds it in there. The nearest
# other card's icon is a quarter card width further than the patch's edge. The patch may reach
# past the region (padded here; the app and the synthetic images cut it from the whole frame).
BALL_PATCH = 0.5


@dataclass(frozen=True)
class Region:
    position: str
    species: str
    ball: str
    card_id: str
    image: np.ndarray


def crop(image: np.ndarray, position: str) -> np.ndarray:
    """The part of a card image visible from a slot (the whole card for a Gym)."""
    h, w = image.shape[:2]
    if position == "tree":
        return image
    if position == "top":
        return image[: h // 2]
    if position == "bottom":
        return image[h - h // 2 :]
    if position == "left":
        return image[:, : w // 2]
    if position == "right":
        return image[:, w - w // 2 :]
    raise ValueError(f"unknown position {position!r}")


def ball_box(region_x: float, region_y: float, region_w: float, card_width: float) -> tuple[int, int, int]:
    """(x, y, side) of the Pokéball patch of a region, in the coordinates of the region's frame."""
    side = round(card_width * BALL_PATCH)
    cx = region_x + region_w - card_width * BALL_CENTER[0]
    cy = region_y + card_width * BALL_CENTER[1]
    return round(cx - side / 2), round(cy - side / 2), side


def ball_patch(region: np.ndarray, card_width: int) -> np.ndarray:
    """The Pokéball patch of a region on its own, padded where it reaches past the region."""
    x, y, side = ball_box(0, 0, region.shape[1], card_width)
    pad = side
    padded = cv2.copyMakeBorder(region, pad, pad, pad, pad, cv2.BORDER_REPLICATE)
    return padded[y + pad : y + pad + side, x + pad : x + pad + side]


def load(path: Path) -> np.ndarray:
    image = cv2.imread(str(path), cv2.IMREAD_COLOR)
    if image is None:
        raise FileNotFoundError(path)
    return image


def regions(catalog: dict, cards_dir: Path = validate_catalog.CARDS_DIR) -> Iterator[Region]:
    """Every region of every printed card, then the card back as a Pokédex Gym."""
    for card in sorted(catalog["cards"], key=lambda c: c["id"]):
        image = load(cards_dir / card["image"])
        parts = {"tree": card["tree"]} if card["kind"] == "tree" else card["halves"]
        for position, half in parts.items():
            yield Region(position, half["species"], half.get("ball") or NO_BALL, card["id"], crop(image, position))
    yield Region("tree", POKEDEX, NO_BALL, "back", load(CARD_BACK))


def species_classes(catalog: dict) -> list[str]:
    """Species model outputs: "<position>:<species>", then the Pokédex and the empty slot.

    The app only keeps the outputs of the slot it reads, so the same species seen from two
    positions (different halves of different cards) are separate classes.
    """
    keys = {
        f"{position}:{half['species']}"
        for card in catalog["cards"]
        for position, half in ({"tree": card["tree"]} if card["kind"] == "tree" else card["halves"]).items()
    }
    return sorted(keys) + [f"tree:{POKEDEX}", EMPTY]


def ball_classes() -> list[str]:
    return sorted(validate_catalog.BALLS) + [NO_BALL]


def card_index(catalog: dict) -> dict[str, list[str]]:
    """ "<position>:<species>@<ball>" → card ids printed with it, for the app to pick a free copy."""
    index: dict[str, list[str]] = {}
    for card in sorted(catalog["cards"], key=lambda c: c["id"]):
        parts = {"tree": card["tree"]} if card["kind"] == "tree" else card["halves"]
        for position, half in parts.items():
            key = f"{position}:{half['species']}@{half.get('ball') or NO_BALL}"
            index.setdefault(key, []).append(card["id"])
    return dict(sorted(index.items()))


def labels(catalog: dict) -> dict:
    return {
        "version": 1,
        "species": species_classes(catalog),
        "balls": ball_classes(),
        "ball_patch": BALL_PATCH,
        "cards": card_index(catalog),
    }


def main(argv: list[str] | None = None, out: Path = OUT, catalog: dict | None = None) -> int:
    del argv  # no options
    catalog = catalog if catalog is not None else validate_catalog.load()
    if out.exists():
        shutil.rmtree(out)  # classes may have been renamed or removed
    count = 0
    for region in regions(catalog):
        card_width = region.image.shape[1] * (2 if region.position in ("left", "right") else 1)
        species_dir = out / "species" / region.position / region.species
        species_dir.mkdir(parents=True, exist_ok=True)
        cv2.imwrite(str(species_dir / f"{region.card_id}.png"), region.image)
        if region.species != POKEDEX:  # the card back has no ball
            ball_dir = out / "balls" / region.ball
            ball_dir.mkdir(parents=True, exist_ok=True)
            cv2.imwrite(str(ball_dir / f"{region.position}-{region.card_id}.png"), ball_patch(region.image, card_width))
        count += 1
    (out / "labels.json").write_text(json.dumps(labels(catalog), indent=2, ensure_ascii=False) + "\n")
    print(f"wrote {count} regions to {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
