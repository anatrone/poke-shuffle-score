"""Export the app icon, adaptive icon layers, splash image and favicon from the cover art.

The source (docs/manual/app-icon-source.png) is the Pokémon Shuffle cover: the logo on a
navy background with a faint pattern. The logo is cut out with an alpha matte, so it can sit
on the pattern (icons) or on a plain colour (splash, themed icon).

Writes frontend/assets/images/{icon,android-icon-foreground,android-icon-background,
android-icon-monochrome,splash-icon,favicon,logo}.png; logo is the bare logo, for screens.

Usage: uv run python -m pipeline.export_app_icon [--check]
With --check nothing is written; the exit code is 1 when an output is missing or stale.
"""

from __future__ import annotations

import sys
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "docs" / "manual" / "app-icon-source.png"
OUT = ROOT / "frontend" / "assets" / "images"

# The navy of the cover, used for the adaptive icon and splash backgrounds (app.json).
BACKGROUND_HEX = "#131E45"
# Adaptive icon layers are 108dp; launchers show the central 72dp, and only a 66dp circle
# is safe from every mask shape. The logo (about 2:1) spans 56% of the layer so its
# corners stay inside that circle.
LOGO_IN_LAYER = 0.56
LOGO_IN_ICON = 0.80  # legacy square icon, no mask
LAYER = 512
MONOCHROME = 432
ICON = 1024
# Android 12+ shows the splash image like an icon: a square whose central circle (2/3 of
# its side) is visible. The logo spans 58% of the square so it fits in that circle.
SPLASH = 1024
LOGO_IN_SPLASH = 0.58
FAVICON = 48
LOGO_WIDTH = 900  # the bare logo, shown about 300dp wide at 3x density
# The cover's pattern repeats across the top rows, above the logo.
PATTERN_ROWS = 420
# Colour distance from the navy that marks logo pixels.
LOGO_THRESHOLD = 90


def load(path: Path = SOURCE) -> np.ndarray:
    image = cv2.imread(str(path), cv2.IMREAD_COLOR)
    if image is None:
        raise FileNotFoundError(path)
    return image


def background_colour(image: np.ndarray) -> np.ndarray:
    return np.median(image[:PATTERN_ROWS].reshape(-1, 3), axis=0)


def logo_matte(image: np.ndarray) -> tuple[np.ndarray, tuple[int, int, int, int]]:
    """Alpha (0–255) of the logo and its bounding box (x0, y0, x1, y1) in the source.

    Logo pixels are far from the navy. Holes inside the letters (the navy showing through
    "o" and "e") are kept transparent: only regions touching the logo's outline are filled.
    """
    distance = np.abs(image.astype(int) - background_colour(image)).sum(axis=2)
    mask = (distance > LOGO_THRESHOLD).astype(np.uint8) * 255
    # Ignore the pattern and the publisher mark: keep only large connected parts.
    count, labels, stats, _ = cv2.connectedComponentsWithStats(mask)
    big = [i for i in range(1, count) if stats[i, cv2.CC_STAT_AREA] > 0.002 * mask.size]
    mask = np.isin(labels, big).astype(np.uint8) * 255
    # The publisher mark sits well below the tiles; drop anything under the tiles' row.
    ys, xs = np.nonzero(mask)
    rows = np.bincount(ys, minlength=mask.shape[0])
    filled = np.nonzero(rows)[0]
    gaps = np.nonzero(np.diff(filled) > 40)[0]
    bottom = filled[gaps[0]] if len(gaps) else filled[-1]
    mask[bottom + 1 :] = 0
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    ys, xs = np.nonzero(mask)
    box = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
    alpha = cv2.GaussianBlur(mask, (3, 3), 0)
    return alpha, box


def cutout(image: np.ndarray) -> np.ndarray:
    """The logo as BGRA, cropped to its box."""
    alpha, (x0, y0, x1, y1) = logo_matte(image)
    return np.dstack([image, alpha])[y0:y1, x0:x1]


def pattern(image: np.ndarray, size: int) -> np.ndarray:
    side = min(PATTERN_ROWS, image.shape[1])
    return cv2.resize(image[:side, :side], (size, size), interpolation=cv2.INTER_AREA)


def fit(logo: np.ndarray, width: int) -> np.ndarray:
    height = round(logo.shape[0] * width / logo.shape[1])
    return cv2.resize(logo, (width, height), interpolation=cv2.INTER_AREA)


def place(canvas: np.ndarray, logo: np.ndarray) -> np.ndarray:
    """Centres a BGRA logo on a BGR or BGRA canvas (alpha over)."""
    out = canvas.copy()
    h, w = logo.shape[:2]
    y, x = (canvas.shape[0] - h) // 2, (canvas.shape[1] - w) // 2
    a = logo[..., 3:4].astype(float) / 255
    region = out[y : y + h, x : x + w]
    region[..., :3] = (logo[..., :3] * a + region[..., :3] * (1 - a)).astype(np.uint8)
    if canvas.shape[2] == 4:
        region[..., 3] = np.maximum(region[..., 3], logo[..., 3])
    return out


def monochrome(logo: np.ndarray, size: int) -> np.ndarray:
    """Themed icon: white where the logo is bright (yellow letters, white tiles).

    The launcher tints it, so only alpha matters. A plain silhouette would be one blob; keeping
    the bright parts leaves "Pokémon" readable and "SHUFFLE" cut out of the tiles.
    """
    hsv = cv2.cvtColor(logo[..., :3], cv2.COLOR_BGR2HSV)
    yellow = (hsv[..., 0] >= 18) & (hsv[..., 0] <= 38) & (hsv[..., 1] > 110) & (hsv[..., 2] > 150)
    white = (hsv[..., 1] < 45) & (hsv[..., 2] > 200)
    alpha = np.where(yellow | white, logo[..., 3], 0).astype(np.uint8)
    glyph = np.dstack([np.full(alpha.shape + (3,), 255, np.uint8), alpha])
    canvas = np.zeros((size, size, 4), np.uint8)
    out = place(canvas, fit(glyph, round(size * LOGO_IN_LAYER)))
    out[..., :3] = 255  # blending with the empty canvas darkened the soft edges
    return out


def render(image: np.ndarray) -> dict[str, np.ndarray]:
    logo = cutout(image)
    transparent = np.zeros((LAYER, LAYER, 4), np.uint8)
    return {
        "icon": place(pattern(image, ICON), fit(logo, round(ICON * LOGO_IN_ICON))),
        "android-icon-foreground": place(transparent, fit(logo, round(LAYER * LOGO_IN_LAYER))),
        "android-icon-background": pattern(image, LAYER),
        "android-icon-monochrome": monochrome(logo, MONOCHROME),
        "splash-icon": place(np.zeros((SPLASH, SPLASH, 4), np.uint8), fit(logo, round(SPLASH * LOGO_IN_SPLASH))),
        "favicon": cv2.resize(
            place(pattern(image, ICON), fit(logo, round(ICON * LOGO_IN_ICON))),
            (FAVICON, FAVICON),
            interpolation=cv2.INTER_AREA,
        ),
        "logo": fit(logo, LOGO_WIDTH),
    }


# OpenCV rounds a few pixels differently across CPUs (the CI runner is x86_64 Linux, a Mac is
# arm64): measured at most 1 level out of 255. Anything above this is a real change.
TOLERANCE = 2


def is_current(path: Path, expected: np.ndarray) -> bool:
    current = cv2.imread(str(path), cv2.IMREAD_UNCHANGED)
    if current is None or current.shape != expected.shape:
        return False
    return int(np.abs(current.astype(int) - expected.astype(int)).max()) <= TOLERANCE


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
            print(f"stale or missing: {path.relative_to(out.parent.parent.parent) if out == OUT else path}")
        print("Run: uv run python -m pipeline.export_app_icon")
        return 1
    if not check:
        print(f"wrote {len(images)} images to {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
