"""Export the expansion symbols (Kanto, Johto, Hoenn, Sinnoh, promo) from the game's legend.

The source (docs/manual/legend.png) is the reskin's reference sheet; its "Cartas e Expansões"
panel shows one symbol per expansion on a flat navy panel. Each symbol is cut out with an
alpha matte and written square, centred, to frontend/assets/images/expansions/<expansion>.png.

Usage: uv run python -m pipeline.export_expansion_icons [--check]
With --check nothing is written; the exit code is 1 when an output is missing or stale.
"""

from __future__ import annotations

import sys
from pathlib import Path

import cv2
import numpy as np

from pipeline.export_app_icon import TOLERANCE, is_current

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "docs" / "manual" / "legend.png"
OUT = ROOT / "frontend" / "assets" / "images" / "expansions"

# Box (x0, y0, x1, y1) around each symbol in the 870x560 legend, a few pixels of panel around it.
BOXES = {
    "kanto": (462, 113, 522, 171),
    "johto": (462, 166, 522, 220),
    "hoenn": (462, 218, 522, 276),
    "sinnoh": (462, 271, 522, 327),
    "promo": (462, 334, 522, 389),
}
SIZE = 96  # 32dp at 3x density
# Colour distance from the panel that marks symbol pixels.
THRESHOLD = 90


def load(path: Path = SOURCE) -> np.ndarray:
    image = cv2.imread(str(path), cv2.IMREAD_COLOR)
    if image is None:
        raise FileNotFoundError(path)
    return image


def matte(crop: np.ndarray) -> np.ndarray:
    """Alpha (0–255) of the symbol: its largest part, with the holes inside it filled."""
    border = np.concatenate([crop[0], crop[-1], crop[:, 0], crop[:, -1]])
    distance = np.abs(crop.astype(int) - np.median(border, axis=0)).sum(axis=2)
    mask = (distance > THRESHOLD).astype(np.uint8) * 255
    count, labels, stats, _ = cv2.connectedComponentsWithStats(mask)
    if count < 2:
        raise ValueError("no symbol found")
    biggest = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    mask = (labels == biggest).astype(np.uint8) * 255
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    # Fill holes: whatever the outside flood fill does not reach belongs to the symbol.
    outside = np.pad(mask, 1).copy()
    cv2.floodFill(outside, None, (0, 0), 255)
    mask |= ~outside[1:-1, 1:-1]
    return cv2.GaussianBlur(mask, (3, 3), 0)


def cutout(image: np.ndarray, box: tuple[int, int, int, int]) -> np.ndarray:
    """The symbol as a SIZE x SIZE BGRA image, centred with a small margin."""
    x0, y0, x1, y1 = box
    crop = image[y0:y1, x0:x1]
    alpha = matte(crop)
    ys, xs = np.nonzero(alpha > 0)
    symbol = np.dstack([crop, alpha])[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
    side = max(symbol.shape[:2])
    square = np.zeros((side, side, 4), np.uint8)
    y, x = (side - symbol.shape[0]) // 2, (side - symbol.shape[1]) // 2
    square[y : y + symbol.shape[0], x : x + symbol.shape[1]] = symbol
    inner = round(SIZE * 0.94)
    scaled = cv2.resize(square, (inner, inner), interpolation=cv2.INTER_CUBIC)
    out = np.zeros((SIZE, SIZE, 4), np.uint8)
    m = (SIZE - inner) // 2
    out[m : m + inner, m : m + inner] = scaled
    return out


def render(image: np.ndarray) -> dict[str, np.ndarray]:
    return {name: cutout(image, box) for name, box in BOXES.items()}


def main(argv: list[str] | None = None, source: Path = SOURCE, out: Path = OUT) -> int:
    check = "--check" in (argv if argv is not None else sys.argv[1:])
    images = render(load(source))
    stale = []
    for name, image in images.items():
        path = out / f"{name}.png"
        if check:
            if not is_current(path, image):
                stale.append(path)
        else:
            out.mkdir(parents=True, exist_ok=True)
            cv2.imwrite(str(path), image, [cv2.IMWRITE_PNG_COMPRESSION, 9])
    if stale:
        for path in stale:
            print(f"stale or missing: {path}")
        print("Run: uv run python -m pipeline.export_expansion_icons")
        return 1
    if not check:
        print(f"wrote {len(images)} images to {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
