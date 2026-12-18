"""Bundle the trained recognition models in the app.

Copies backend/models/{species,balls}.tflite to frontend/assets/ml/ and writes
frontend/src/recognition/model-info.json: the classes of both models and the guide frame
geometry they were trained on (frame size, regions, ball patches, input sizes), so the app cuts
its inputs exactly as pipeline.synth_dataset did.

It also writes frontend/src/recognition/parity.json: a few pixels of every model input, cut by
the Python code from a frame drawn by a formula, that the app's tests compare with its own cuts.

Usage: uv run python -m pipeline.export_models
"""

from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

import cv2
import numpy as np

from pipeline import crop_halves
from pipeline import synth_dataset as synth

ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / "models"
FRONTEND = ROOT.parent / "frontend"
NAMES = ("species", "balls")
# Pixels of each input kept in parity.json: a coarse grid.
PARITY_STEP = {"species": 37, "balls": 19}


def formula_frame() -> np.ndarray:
    """A deterministic RGB frame with detail at every scale, drawn the same way by the app's tests."""
    y, x = np.mgrid[0 : synth.FRAME_H, 0 : synth.FRAME_W]
    r = (x * 7 + y * 3) % 256
    g = (x * x + y * 5) % 256
    b = ((x // 8) * 31 + (y // 8) * 17) % 256
    return np.dstack([r, g, b]).astype(np.uint8)


def parity() -> dict:
    """Sampled pixels of every input the app cuts from formula_frame (RGB)."""
    rgb = formula_frame()
    bgr = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)  # synth works in BGR like OpenCV
    cut = synth.regions(bgr)
    out: dict = {"species": {}, "balls": {}}
    for position in crop_halves.POSITIONS:
        inputs = {
            "species": cv2.cvtColor(synth.species_input(cut[position]), cv2.COLOR_BGR2RGB),
            "balls": cv2.cvtColor(synth.ball_input(bgr, position), cv2.COLOR_BGR2RGB),
        }
        for model, image in inputs.items():
            step = PARITY_STEP[model]
            out[model][position] = [
                [int(yy), int(xx), *map(int, image[yy, xx])]
                for yy in range(0, image.shape[0], step)
                for xx in range(0, image.shape[1], step)
            ]
    return out


def model_info(models: Path) -> dict:
    reports = {name: json.loads((models / f"{name}.json").read_text()) for name in NAMES}
    return {
        "version": 1,
        "frame": {"width": synth.FRAME_W, "height": synth.FRAME_H, "cardWidth": synth.CARD_W},
        "regions": {p: list(r) for p, r in synth.REGIONS.items()},
        "ball": {"center": list(crop_halves.BALL_CENTER), "patch": crop_halves.BALL_PATCH},
        "species": {"input": reports["species"]["input"], "classes": reports["species"]["classes"]},
        "balls": {"input": reports["balls"]["input"], "classes": reports["balls"]["classes"]},
        "empty": crop_halves.EMPTY,
        "pokedex": crop_halves.POKEDEX,
        "noBall": crop_halves.NO_BALL,
    }


def write_json(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=1, ensure_ascii=False) + "\n")


def main(argv: list[str] | None = None, models: Path = MODELS, frontend: Path = FRONTEND) -> int:
    del argv  # no options
    missing = [n for n in NAMES for ext in ("tflite", "json") if not (models / f"{n}.{ext}").exists()]
    if missing:
        print(f"missing models in {models}: {missing}. Run: uv run python -m pipeline.train")
        return 1
    ml = frontend / "assets" / "ml"
    ml.mkdir(parents=True, exist_ok=True)
    for name in NAMES:
        shutil.copyfile(models / f"{name}.tflite", ml / f"{name}.tflite")
    recognition = frontend / "src" / "recognition"
    write_json(recognition / "model-info.json", model_info(models))
    write_json(recognition / "parity.json", parity())
    print(f"exported {', '.join(NAMES)} to {ml} and {recognition}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
