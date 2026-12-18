"""Export the icons of the support card (docs/manual/card-of-support.png) for the app.

The support card explains the game's symbols on one 870x560 picture. The app shows its
content as text, with the icons cut out of the picture: the 14 Pokémon types, the Forest
Shuffle equivalents (Pokécentro, Ginásio...), and the symbols printed on the cards. Each is
matted against the panel behind it and written to frontend/assets/images/support/<name>.png.

The dragon type is not on the support card: only Mew and Mewtwo have it, so its badge is cut
from their card (ES01) instead.

Usage: uv run python -m pipeline.export_support_icons [--check]
With --check nothing is written; the exit code is 1 when an output is missing or stale.
"""

from __future__ import annotations

import sys
from pathlib import Path

import cv2
import numpy as np

from pipeline.export_app_icon import is_current

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "docs" / "manual" / "card-of-support.png"
OUT = ROOT / "frontend" / "assets" / "images" / "support"
DRAGON_SOURCE = (
    ROOT / "backend" / "assets" / "cards" / "horizontal" / "promotional_cards" / "pokemon_shuffle_card_es01.png"
)
# Mew's badge on ES01 (560x870), radius about 26.
DRAGON_CENTRE = (45, 648)

# The type badges: two rows of seven circles (radius about 25), named as the catalog does.
TYPE_ROWS = (
    (138, ["terrestre", "agua", "venenoso", "normal", "fogo", "planta", "voador"]),
    (206, ["inseto", "psiquico", "eletrico", "sombrio", "fantasma", "metal", "fada"]),
)
TYPE_X = [71.5, 125, 178, 231, 284, 337, 390]
TYPE_HALF = 32  # search window around each badge; the badge itself is found as a circle
TYPE_RADIUS = (21, 29)
# Small square icons of the Forest Shuffle equivalents: centre (x, y).
EQUIVALENTS = {
    "pokecentro": (58, 314),
    "ginasio": (58, 338.5),
    "pokedex": (58, 363),
    "rocket": (242.5, 314),
    "arena": (241.5, 338.5),
    "clareira": (241, 363),
}
EQUIVALENT_HALF = 12
# The symbols printed on the cards (x0, y0, x1, y1).
SYMBOLS = {
    "pontos": (40, 440, 115, 502),
    "custo-pokebola": (127, 439, 205, 492),
    "custo-cartas": (240, 443, 288, 503),
    "ganhe-carta": (325, 443, 373, 503),
    "nova-jogada": (393, 443, 455, 502),
    "baixar-gratis": (472, 444, 532, 506),
    "nome-pokemon": (540, 439, 827, 502),
}

TYPE_SIZE = 96
EQUIVALENT_SIZE = 64
SYMBOL_HEIGHT = 120
# Colour distance from the panel that marks icon pixels.
THRESHOLD = 70
# In "all" mode, parts smaller than this share of the biggest one are noise.
MIN_PART = 0.02


def load(path: Path = SOURCE) -> np.ndarray:
    image = cv2.imread(str(path), cv2.IMREAD_COLOR)
    if image is None:
        raise FileNotFoundError(path)
    return image


def matte(crop: np.ndarray, keep: str = "largest") -> np.ndarray:
    """Alpha (0–255) of the icon on the panel: its largest part, or every sizeable part
    ("all", for symbols made of separate pieces), with the holes inside filled."""
    border = np.concatenate([crop[0], crop[-1], crop[:, 0], crop[:, -1]])
    distance = np.abs(crop.astype(int) - np.median(border, axis=0)).sum(axis=2)
    mask = (distance > THRESHOLD).astype(np.uint8) * 255
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    count, labels, stats, _ = cv2.connectedComponentsWithStats(mask)
    if count < 2:
        raise ValueError("no icon found")
    areas = stats[1:, cv2.CC_STAT_AREA]
    if keep == "largest":
        parts = [1 + int(np.argmax(areas))]
    else:
        parts = [1 + i for i, a in enumerate(areas) if a >= MIN_PART * areas.max()]
    mask = np.isin(labels, parts).astype(np.uint8) * 255
    outside = np.pad(mask, 1).copy()
    cv2.floodFill(outside, None, (0, 0), 255)
    mask |= ~outside[1:-1, 1:-1]
    return cv2.GaussianBlur(mask, (3, 3), 0)


def cut(image: np.ndarray, box: tuple[float, float, float, float], keep: str) -> np.ndarray:
    """The icon in the box as BGRA, cropped to its alpha."""
    x0, y0, x1, y1 = (int(round(v)) for v in box)
    crop = image[y0:y1, x0:x1]
    alpha = matte(crop, keep)
    ys, xs = np.nonzero(alpha > 0)
    return np.dstack([crop, alpha])[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]


def square(icon: np.ndarray, size: int) -> np.ndarray:
    """The icon centred on a transparent square, resized."""
    side = max(icon.shape[:2])
    canvas = np.zeros((side, side, 4), np.uint8)
    y, x = (side - icon.shape[0]) // 2, (side - icon.shape[1]) // 2
    canvas[y : y + icon.shape[0], x : x + icon.shape[1]] = icon
    return cv2.resize(canvas, (size, size), interpolation=cv2.INTER_CUBIC)


def to_height(icon: np.ndarray, height: int) -> np.ndarray:
    width = round(icon.shape[1] * height / icon.shape[0])
    return cv2.resize(icon, (width, height), interpolation=cv2.INTER_CUBIC)


def badge(image: np.ndarray, cx: float, cy: float) -> np.ndarray:
    """A round type badge as BGRA: the circle found near (cx, cy), with a smooth edge.

    The labels sit right under the badges, so a colour matte would take their tops along;
    the badge is a circle, so its alpha is simply a disc."""
    x0, y0 = int(round(cx - TYPE_HALF)), int(round(cy - TYPE_HALF))
    crop = image[y0 : y0 + 2 * TYPE_HALF, x0 : x0 + 2 * TYPE_HALF]
    gray = cv2.GaussianBlur(cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY), (3, 3), 0)
    found = cv2.HoughCircles(
        gray,
        cv2.HOUGH_GRADIENT,
        dp=1,
        minDist=40,
        param1=120,
        param2=18,
        minRadius=TYPE_RADIUS[0],
        maxRadius=TYPE_RADIUS[1],
    )
    if found is None:
        raise ValueError(f"no badge near {(cx, cy)}")
    # the one closest to the expected centre
    circles = found[0]
    x, y, r = min(circles, key=lambda c: (c[0] - TYPE_HALF) ** 2 + (c[1] - TYPE_HALF) ** 2)
    r += 0.5  # the white ring's outer edge
    scale = 4  # supersampled, for a smooth edge
    big = cv2.resize(crop, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
    yy, xx = np.mgrid[0 : big.shape[0], 0 : big.shape[1]]
    centre = ((x + 0.5) * scale - 0.5, (y + 0.5) * scale - 0.5)
    distance = np.hypot(xx - centre[0], yy - centre[1])
    alpha = np.clip((r * scale - distance) / 2 + 0.5, 0, 1)
    s0, s1 = int(np.floor(centre[1] - r * scale)), int(np.ceil(centre[1] + r * scale))
    t0, t1 = int(np.floor(centre[0] - r * scale)), int(np.ceil(centre[0] + r * scale))
    rgba = np.dstack([big, (alpha * 255).round().astype(np.uint8)])
    return rgba[max(s0, 0) : s1 + 1, max(t0, 0) : t1 + 1]


def render(image: np.ndarray, dragon_card: np.ndarray | None = None) -> dict[str, np.ndarray]:
    out: dict[str, np.ndarray] = {}
    for cy, names in TYPE_ROWS:
        for cx, name in zip(TYPE_X, names, strict=True):
            out[f"type-{name}"] = square(badge(image, cx, cy), TYPE_SIZE)
    if dragon_card is None:
        dragon_card = load(DRAGON_SOURCE)
    out["type-dragao"] = square(badge(dragon_card, *DRAGON_CENTRE), TYPE_SIZE)
    for name, (cx, cy) in EQUIVALENTS.items():
        box = (cx - EQUIVALENT_HALF, cy - EQUIVALENT_HALF, cx + EQUIVALENT_HALF, cy + EQUIVALENT_HALF)
        out[f"equivalent-{name}"] = square(cut(image, box, "largest"), EQUIVALENT_SIZE)
    for name, box in SYMBOLS.items():
        out[f"symbol-{name}"] = to_height(cut(image, box, "all"), SYMBOL_HEIGHT)
    return out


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
        print("Run: uv run python -m pipeline.export_support_icons")
        return 1
    if not check:
        print(f"wrote {len(images)} images to {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
