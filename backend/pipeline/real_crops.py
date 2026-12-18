"""Training images cut from the real photos (backend/assets/photos_test/), added to the synthetic set.

Each labelled photo (pipeline.label_photos) is warped onto the guide frame as in pipeline.evaluate,
a little off each time (as a hand would hold it) and, half the time, with the synthetic camera
effects on top. The five regions and the ball icons go into the training folders of
backend/assets/synth/, next to the synthetic images, named real_*.jpg so a new run replaces them.

To measure what the real photos add, the Gyms are split into FOLDS groups: with --fold N the
photos of group N are left out, and pipeline.evaluate --fold N measures them, so every photo can be
measured by a model that never saw it. Photos of one Gym card stay together, since they show the
same build shot several times as cards were added. Without --fold every photo is used.

Usage: uv run python -m pipeline.real_crops [--fold N] [--copies N] [--seed S]
"""

from __future__ import annotations

import argparse
import json
import sys
from collections import Counter
from pathlib import Path

import cv2
import numpy as np

from pipeline import synth_dataset as synth
from pipeline.crop_halves import POSITIONS
from pipeline.evaluate import JITTER, PHOTOS, expected, guide_frame

ROOT = Path(__file__).resolve().parents[1]
SYNTH = ROOT / "assets" / "synth"
PREFIX = "real_"
FOLDS = 3
# How far off the guide each copy is, in units of evaluate's --jitter.
COPY_JITTER = 1.5


def gym(label: dict) -> str:
    """The Gym card of a photo: photos of one build share it."""
    return label["tree"].get("card") or label["tree"]["species"]


def folds(labels: dict, count: int = FOLDS) -> dict[str, int]:
    """The fold of each Gym card: the largest Gyms first, each into the fold with fewest photos so
    far, so the folds come out about the same size (and the same on every run)."""
    sizes = Counter(gym(label) for label in labels.values())
    filled = [0] * count
    out: dict[str, int] = {}
    for card, size in sorted(sizes.items(), key=lambda item: (-item[1], item[0])):
        fold = filled.index(min(filled))
        out[card] = fold
        filled[fold] += size
    return out


def held_out(labels: dict, fold: int | None) -> dict:
    """The photos of a fold (none without one)."""
    if fold is None:
        return {}
    of = folds(labels)
    return {name: label for name, label in labels.items() if of[gym(label)] == fold}


def usable(labels: dict) -> dict:
    """Photos the labelling placed: the Gym found and every position read."""
    return {name: label for name, label in labels.items() if "corners" in label and all(p in label for p in POSITIONS)}


def clear(synth_dir: Path) -> int:
    """Removes the real crops of an earlier run."""
    old = list(synth_dir.glob(f"*/train/*/{PREFIX}*.jpg"))
    for path in old:
        path.unlink()
    return len(old)


def generate(labels: dict, photos: Path, synth_dir: Path, copies: int, seed: int, fold: int | None = None) -> Counter:
    """Writes the crops of the photos not held out; returns how many images each model got."""
    manifest = json.loads((synth_dir / "manifest.json").read_text())
    index = {model: {c: i for i, c in enumerate(classes)} for model, classes in manifest["classes"].items()}
    rng = np.random.default_rng(seed)
    written: Counter = Counter()

    def save(model: str, cls: str, image: np.ndarray, name: str) -> None:
        folder = synth_dir / model / "train" / f"{index[model][cls]:03d}"
        folder.mkdir(parents=True, exist_ok=True)
        cv2.imwrite(str(folder / f"{PREFIX}{name}.jpg"), image, [cv2.IMWRITE_JPEG_QUALITY, 92])
        written[model] += 1

    labels = usable(labels)
    skip = held_out(labels, fold)
    for name, label in sorted(labels.items()):
        if name in skip:
            continue
        photo = cv2.imread(str(photos / name))
        if photo is None:
            raise FileNotFoundError(photos / name)
        stem = Path(name).stem
        for k in range(copies):
            shift = rng.normal(0, COPY_JITTER * JITTER * synth.CARD_W, (4, 2))
            frame = guide_frame(photo, label["corners"], shift)
            if rng.random() < 0.5:
                frame = synth.photograph(rng, frame)
            cut = synth.regions(frame)
            for position in POSITIONS:
                species, ball = expected(label, position)
                save("species", species, synth.species_input(cut[position]), f"{stem}_{k}_{position}")
                if ball is not None:
                    save("balls", ball, synth.ball_input(frame, position), f"{stem}_{k}_{position}")
    return written


def main(argv: list[str] | None = None, photos: Path = PHOTOS, synth_dir: Path = SYNTH) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--copies", type=int, default=20, help="images per training photo (default 20)")
    parser.add_argument("--seed", type=int, default=0)
    parser.add_argument("--fold", type=int, choices=range(FOLDS), help="leave this group of Gyms out")
    args = parser.parse_args(argv)
    path = photos / "labels.json"
    if not path.exists():
        print(f"no {path}: run uv run python -m pipeline.label_photos")
        return 1
    if not (synth_dir / "manifest.json").exists():
        print(f"no dataset in {synth_dir}: run uv run python -m pipeline.synth_dataset first")
        return 1
    labels = usable(json.loads(path.read_text()))
    removed = clear(synth_dir)
    written = generate(labels, photos, synth_dir, args.copies, args.seed, args.fold)
    out = held_out(labels, args.fold)
    gyms = sorted({gym(label) for label in out.values()})
    trained = len(labels) - len(out)
    print(f"{len(labels)} photos: {trained} trained on, {len(out)} held out (Gyms {', '.join(gyms) or 'none'})")
    print(f"wrote {dict(written)} images ({removed} from an earlier run removed)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
