"""Accuracy of the recognition models on real photos (backend/assets/photos_test/).

Each photo has its answer in labels.json (pipeline.label_photos): the Gym's corners in the photo,
and the species and Pokéball seen at each position. The app shows a guide frame and the player
lines the Gym up with it; here the photo is warped so the Gym's corners land on the frame's Gym
region, optionally a little off (`--jitter`, as a hand would hold it), and the five regions go
through the models exactly as the synthetic images did.

Usage: uv run python -m pipeline.evaluate [--jitter N] [--seed S] [--samples DIR] [--fold N]
Prints accuracy per model and position and every mistake. With --samples, the cut regions of each
photo are saved there as images, to see what the models saw. With --fold N, only the photos that
pipeline.real_crops --fold N kept out of training are measured.
"""

from __future__ import annotations

import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

import cv2
import numpy as np

from pipeline import synth_dataset as synth
from pipeline.crop_halves import EMPTY, NO_BALL, POKEDEX, POSITIONS

ROOT = Path(__file__).resolve().parents[1]
PHOTOS = ROOT / "assets" / "photos_test"
MODELS = ROOT / "models"
# Hand misalignment for --jitter, as fractions of the card width: corner shift per unit of N.
JITTER = 0.03


class Model:
    def __init__(self, path: Path) -> None:
        import tensorflow as tf

        report = json.loads(path.with_suffix(".json").read_text())
        self.classes: list[str] = report["classes"]
        self.interpreter = tf.lite.Interpreter(model_path=str(path.with_suffix(".tflite")))
        self.interpreter.allocate_tensors()
        self.input = self.interpreter.get_input_details()[0]["index"]
        self.output = self.interpreter.get_output_details()[0]["index"]

    def predict(self, bgr: np.ndarray) -> tuple[str, float]:
        rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        self.interpreter.set_tensor(self.input, rgb[None].astype(np.uint8))
        self.interpreter.invoke()
        scores = self.interpreter.get_tensor(self.output)[0]
        best = int(np.argmax(scores))
        return self.classes[best], float(scores[best])


def guide_frame(photo: np.ndarray, corners: list[list[float]], shift: np.ndarray | None = None) -> np.ndarray:
    """The photo as the guide frame sees it: the Gym's corners (TL, TR, BR, BL) on its region."""
    x, y, w, h = synth.REGIONS["tree"]
    target = np.float32([[x, y], [x + w, y], [x + w, y + h], [x, y + h]])
    if shift is not None:
        target = target + shift.astype(np.float32)
    H = cv2.getPerspectiveTransform(np.float32(corners), target)
    return cv2.warpPerspective(photo, H, (synth.FRAME_W, synth.FRAME_H), flags=cv2.INTER_AREA)


def expected(label: dict, position: str) -> tuple[str, str | None]:
    """Species class and Pokéball class the models should answer (ball None: not asked)."""
    part = label[position]
    species = part["species"]
    if position == "tree":
        if species == POKEDEX:
            return f"tree:{POKEDEX}", None
        return f"tree:{species}", part["ball"]
    if species == EMPTY:
        return EMPTY, None
    return f"{position}:{species}", part["ball"] or NO_BALL


def evaluate(labels: dict, photos: Path, species: Model, balls: Model, jitter: float, seed: int, samples: Path | None):
    rng = np.random.default_rng(seed)
    results = []
    for name, label in sorted(labels.items()):
        if "corners" not in label:
            continue
        photo = cv2.imread(str(photos / name))
        if photo is None:
            raise FileNotFoundError(photos / name)
        shift = rng.normal(0, jitter * JITTER * synth.CARD_W, (4, 2)) if jitter else None
        frame = guide_frame(photo, label["corners"], shift)
        cut = synth.regions(frame)
        if samples is not None:
            samples.mkdir(parents=True, exist_ok=True)
            cv2.imwrite(str(samples / f"{Path(name).stem}.jpg"), frame)
        for position in POSITIONS:
            want_species, want_ball = expected(label, position)
            got, confidence = species.predict(synth.species_input(cut[position]))
            results.append(("species", position, name, want_species, got, confidence))
            if want_ball is not None:
                got, confidence = balls.predict(synth.ball_input(frame, position))
                results.append(("balls", position, name, want_ball, got, confidence))
    return results


def report(results: list[tuple]) -> dict:
    table: dict[str, dict[str, list[int]]] = defaultdict(lambda: defaultdict(lambda: [0, 0]))
    for model, position, _, want, got, _ in results:
        for key in (position, "all"):
            table[model][key][0] += int(want == got)
            table[model][key][1] += 1
    summary = {m: {p: round(r / t, 3) for p, (r, t) in rows.items()} for m, rows in table.items()}
    for model, rows in table.items():
        line = "  ".join(f"{p} {r}/{t}" for p, (r, t) in rows.items())
        print(f"{model:8s} {line}")
    mistakes = [r for r in results if r[3] != r[4]]
    for model, position, name, want, got, confidence in mistakes:
        print(f"  {model:7s} {name} {position:6s} want {want:30s} got {got} ({confidence:.2f})")
    confident = Counter(model for model, *_, confidence in results if confidence >= 0.9)
    right_confident = Counter(r[0] for r in results if r[5] >= 0.9 and r[3] == r[4])
    for model in table:
        if confident[model]:
            print(f"{model}: {right_confident[model]}/{confident[model]} right when confidence >= 0.9")
    return summary


def main(argv: list[str] | None = None, photos: Path = PHOTOS, models: Path = MODELS) -> int:
    args = argv if argv is not None else sys.argv[1:]
    jitter = float(args[args.index("--jitter") + 1]) if "--jitter" in args else 0.0
    seed = int(args[args.index("--seed") + 1]) if "--seed" in args else 0
    samples = Path(args[args.index("--samples") + 1]) if "--samples" in args else None
    path = photos / "labels.json"
    if not path.exists():
        print(f"no {path}: run uv run python -m pipeline.label_photos")
        return 1
    labels = json.loads(path.read_text())
    if "--fold" in args:
        from pipeline.real_crops import held_out, usable

        labels = held_out(usable(labels), int(args[args.index("--fold") + 1]))
        print(f"{len(labels)} held-out photos")
    species, balls = Model(models / "species"), Model(models / "balls")
    results = evaluate(labels, photos, species, balls, jitter, seed, samples)
    report(results)
    return 0


if __name__ == "__main__":
    sys.exit(main())
