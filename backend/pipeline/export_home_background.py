"""Export the home screen's background from a forest painting.

The source (docs/manual/home-background.jpg) is a 16:9 frame with black letterbox bars. The
bars are cut off, and the top and bottom are darkened so the buttons drawn there stay
readable; the app covers the screen with it, centred a little right of the middle (FOCUS_X)
where the pond and the poppies are.

Usage: uv run python -m pipeline.export_home_background [--check]
With --check nothing is written; the exit code is 1 when the output is missing or stale.
"""

from __future__ import annotations

import sys
from pathlib import Path

import cv2
import numpy as np

from pipeline.export_app_icon import is_current

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "docs" / "manual" / "home-background.jpg"
OUT = ROOT / "frontend" / "assets" / "images" / "home-background.jpg"

BAR_LEVEL = 12  # rows darker than this on average are letterbox
FOCUS_X = 0.58  # horizontal point the app keeps in view (also in src/ui/theme.ts)
TOP_SHADE = (0.28, 0.45)  # (fraction of the height darkened, strength at the edge)
BOTTOM_SHADE = (0.3, 0.55)
OVERALL = 0.9
JPEG_QUALITY = 85


def load(path: Path = SOURCE) -> np.ndarray:
    image = cv2.imread(str(path), cv2.IMREAD_COLOR)
    if image is None:
        raise FileNotFoundError(path)
    return image


def without_bars(image: np.ndarray) -> np.ndarray:
    rows = image.mean(axis=(1, 2))
    content = np.nonzero(rows > BAR_LEVEL)[0]
    return image[content[0] : content[-1] + 1]


def shade(height: int) -> np.ndarray:
    """Brightness per row: darker toward the top and the bottom."""
    y = np.linspace(0, 1, height)
    top, top_strength = TOP_SHADE
    bottom, bottom_strength = BOTTOM_SHADE
    factor = np.full(height, OVERALL)
    factor *= 1 - top_strength * np.clip(1 - y / top, 0, 1) ** 2
    factor *= 1 - bottom_strength * np.clip(1 - (1 - y) / bottom, 0, 1) ** 2
    return factor


def render(image: np.ndarray) -> np.ndarray:
    body = without_bars(image).astype(np.float32)
    out = body * shade(body.shape[0])[:, None, None]
    return np.clip(out, 0, 255).round().astype(np.uint8)


def encoded(image: np.ndarray) -> np.ndarray:
    ok, data = cv2.imencode(".jpg", image, [cv2.IMWRITE_JPEG_QUALITY, JPEG_QUALITY])
    assert ok
    return cv2.imdecode(data, cv2.IMREAD_COLOR)


def main(argv: list[str] | None = None, source: Path = SOURCE, out: Path = OUT) -> int:
    check = "--check" in (argv if argv is not None else sys.argv[1:])
    image = render(load(source))
    if check:
        if not is_current(out, encoded(image)):
            print(f"stale or missing: {out}")
            print("Run: uv run python -m pipeline.export_home_background")
            return 1
        return 0
    out.parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(out), image, [cv2.IMWRITE_JPEG_QUALITY, JPEG_QUALITY])
    print(f"wrote {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
