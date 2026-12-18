"""Export the layers of the app's opening screen from the Pokémon Shuffle cover art.

The cover (docs/manual/cover-art.png) is landscape and phones are portrait, so the screen is
not one picture: the app lays three layers out for whatever screen it runs on.

- background.jpg: the art without its logo and disclaimer, extended up and down by mirroring
  it, very blurred and darker toward the ends. The app covers the screen with it.
- art.webp: the art itself with transparent, feathered edges. The app sizes it from the logo
  (geometry in frontend/src/ui/splash-geometry.json) and centres the logo on the screen.
- badge.webp: the art's "fan-made, non-profit" notice, rounded, shown at the bottom.

Usage: uv run python -m pipeline.export_splash [--check]
With --check nothing is written; the exit code is 1 when an output is missing or stale.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import cv2
import numpy as np


ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "docs" / "manual" / "cover-art.png"
OUT = ROOT / "frontend" / "assets" / "images" / "splash"
GEOMETRY = ROOT / "frontend" / "src" / "ui" / "splash-geometry.json"

# In the 1000x667 cover art:
LOGO = (225, 90, 765, 350)  # x0, y0, x1, y1 of "Pokémon" and the SHUFFLE tiles
BOTTOM = 580  # last row above the art's own disclaimer
BADGE = (2, 588, 336, 641)  # the disclaimer
# Native splash colour (app.json), the dark green the background fades to.
NATIVE_HEX = "#292D1B"

ART_SCALE = 2  # art.png is the art at twice its size, for sharp phones
FADE_TOP, FADE_BOTTOM, FADE_SIDE = 85, 120, 70  # art rows/columns faded to transparent
BADGE_SCALE = 3
BADGE_RADIUS = 36
JPEG_QUALITY = 85
WEBP_QUALITY = 90  # lossy, with an alpha channel


def load(path: Path = SOURCE) -> np.ndarray:
    image = cv2.imread(str(path), cv2.IMREAD_COLOR)
    if image is None:
        raise FileNotFoundError(path)
    return image


def without_text(art: np.ndarray) -> np.ndarray:
    """The art with the logo and the disclaimer painted over from their surroundings."""
    h, w = art.shape[:2]
    mask = np.zeros((h, w), np.uint8)
    x0, y0, x1, y1 = LOGO
    cv2.rectangle(mask, (x0 - 10, y0 - 10), (x1 + 10, y1 + 10), 255, -1)
    cv2.rectangle(mask, (0, BOTTOM), (BADGE[2] + 14, h), 255, -1)
    small = cv2.resize(art, (w // 4, h // 4), interpolation=cv2.INTER_AREA)
    painted = cv2.inpaint(small, cv2.resize(mask, (w // 4, h // 4)), 9, cv2.INPAINT_TELEA)
    up = cv2.resize(painted, (w, h), interpolation=cv2.INTER_CUBIC)
    clean = art.copy()
    clean[mask > 0] = up[mask > 0]
    return clean


def background(art: np.ndarray) -> np.ndarray:
    h, w = art.shape[:2]
    clean = without_text(art).astype(np.float32)
    body = art[:BOTTOM].astype(np.float32)
    tall = np.vstack([clean[BOTTOM - 1 :: -1], body, clean[BOTTOM - 1 :: -1]])
    wide = np.hstack([tall[:, ::-1][:, w // 2 :], tall, tall[:, ::-1][:, : w // 2]])
    small = cv2.resize(wide, (wide.shape[1] // 2, wide.shape[0] // 2), interpolation=cv2.INTER_AREA)
    blurred = cv2.GaussianBlur(small, (0, 0), 26)
    ys = np.linspace(-1, 1, blurred.shape[0])[:, None]
    xs = np.linspace(-1, 1, blurred.shape[1])[None, :]
    shade = 0.5 - 0.18 * np.abs(ys) - 0.08 * np.abs(xs)
    return np.clip(blurred * shade[..., None], 0, 255).astype(np.uint8)


def smoothstep(a: np.ndarray) -> np.ndarray:
    return a * a * (3 - 2 * a)


def sharp_art(art: np.ndarray) -> np.ndarray:
    band = art[:BOTTOM].astype(np.float32)
    h, w = band.shape[:2]
    y = np.arange(h, dtype=np.float32)[:, None]
    x = np.arange(w, dtype=np.float32)[None, :]
    alpha = (
        np.clip(y / FADE_TOP, 0, 1)
        * np.clip((h - 1 - y) / FADE_BOTTOM, 0, 1)
        * np.clip(x / FADE_SIDE, 0, 1)
        * np.clip((w - 1 - x) / FADE_SIDE, 0, 1)
    )
    size = (w * ART_SCALE, h * ART_SCALE)
    colour = cv2.resize(band, size, interpolation=cv2.INTER_LANCZOS4)
    alpha = cv2.resize(smoothstep(alpha), size, interpolation=cv2.INTER_LINEAR)
    return np.dstack([np.clip(colour, 0, 255), alpha * 255]).round().astype(np.uint8)


def badge(art: np.ndarray) -> np.ndarray:
    x0, y0, x1, y1 = BADGE
    crop = cv2.resize(art[y0:y1, x0:x1], None, fx=BADGE_SCALE, fy=BADGE_SCALE, interpolation=cv2.INTER_LANCZOS4)
    h, w = crop.shape[:2]
    r = BADGE_RADIUS
    mask = np.zeros((h, w), np.uint8)
    cv2.rectangle(mask, (r, 0), (w - r, h), 255, -1)
    cv2.rectangle(mask, (0, r), (w, h - r), 255, -1)
    for cx, cy in [(r, r), (w - r - 1, r), (r, h - r - 1), (w - r - 1, h - r - 1)]:
        cv2.circle(mask, (cx, cy), r, 255, -1, cv2.LINE_AA)
    return np.dstack([crop, mask])


def geometry(art: np.ndarray) -> dict:
    """Where the logo is in art.webp, as fractions of its size, and the layers' aspect ratios."""
    w = art.shape[1]
    x0, y0, x1, y1 = LOGO
    bx0, by0, bx1, by1 = BADGE
    return {
        "art": {
            "aspect": round(w / BOTTOM, 6),
            "logoCenterX": round((x0 + x1) / 2 / w, 6),
            "logoCenterY": round((y0 + y1) / 2 / BOTTOM, 6),
            "logoWidth": round((x1 - x0) / w, 6),
        },
        "badge": {"aspect": round((bx1 - bx0) / (by1 - by0), 6)},
        "nativeBackground": NATIVE_HEX,
    }


def params(name: str) -> list[int]:
    if name.endswith(".jpg"):
        return [cv2.IMWRITE_JPEG_QUALITY, JPEG_QUALITY]
    return [cv2.IMWRITE_WEBP_QUALITY, WEBP_QUALITY]


# A lossy file is current when it decodes close to the render. Encoders differ a little between
# machines (libwebp on macOS and on the Linux CI), so the file cannot be compared with a fresh
# encoding; compression error is about 1.5 levels on average, a 2 px shift of the art about 7.
MEAN_ERROR = 2.5
P99_ERROR = 16


def lossy_current(path: Path, expected: np.ndarray) -> bool:
    current = cv2.imread(str(path), cv2.IMREAD_UNCHANGED)
    if current is None or current.shape != expected.shape:
        return False
    error = np.abs(current.astype(np.int16) - expected.astype(np.int16))
    return float(error.mean()) <= MEAN_ERROR and float(np.percentile(error, 99)) <= P99_ERROR


def render(art: np.ndarray) -> dict[str, np.ndarray]:
    return {"background.jpg": background(art), "art.webp": sharp_art(art), "badge.webp": badge(art)}


def main(argv: list[str] | None = None, source: Path = SOURCE, out: Path = OUT, geometry_path: Path = GEOMETRY) -> int:
    check = "--check" in (argv if argv is not None else sys.argv[1:])
    art = load(source)
    images = render(art)
    info = json.dumps(geometry(art), indent=2) + "\n"
    stale = []
    for name, image in images.items():
        path = out / name
        if check:
            if not lossy_current(path, image):
                stale.append(path)
        else:
            out.mkdir(parents=True, exist_ok=True)
            cv2.imwrite(str(path), image, params(name))
    if check:
        if not geometry_path.exists() or geometry_path.read_text() != info:
            stale.append(geometry_path)
    else:
        geometry_path.write_text(info)
    if stale:
        for path in stale:
            print(f"stale or missing: {path}")
        print("Run: uv run python -m pipeline.export_splash")
        return 1
    if not check:
        print(f"wrote {len(images)} images to {out} and {geometry_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
