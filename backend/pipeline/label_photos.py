"""Find what each test photo shows: the Gym and the half of each card around it.

Every visible card is matched against the card scans with SIFT. The Gym is the tree card found;
the other cards are assigned to the slot their centre falls in, seen from the Gym. Copies of a
species that differ only in their Pokéball are told apart by comparing the ball icon.

Writes <photos>/labels.json and, for review, <photos>/review/<photo>.jpg with the result drawn.
"""

from __future__ import annotations

import hashlib
import json
import sys
from collections import defaultdict
from pathlib import Path

import cv2
import numpy as np

from pipeline import validate_catalog
from pipeline.crop_halves import BALL_CENTER, EMPTY, NO_BALL, crop

ROOT = Path(__file__).resolve().parents[1]
CARDS = ROOT / "assets" / "cards"
PHOTOS = ROOT / "assets" / "photos_test"

REF_HEIGHT = 600  # card scans are matched at this height
PHOTO_SIDE = 1800  # photos are matched with this longest side
MIN_INLIERS = 15
SLOTS = ("top", "bottom", "left", "right")
# Centre of a slot's card seen from the Gym, in card widths (x) and heights (y).
SLOT_CENTRES = {"top": (0, -0.5), "bottom": (0, 0.5), "left": (-0.5, 0), "right": (0.5, 0)}
SLOT_TOLERANCE = 0.25


def gray(image: np.ndarray, side: int) -> np.ndarray:
    g = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if image.ndim == 3 else image
    s = side / max(g.shape) if side else REF_HEIGHT / g.shape[0]
    return cv2.resize(g, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)


class References:
    """SIFT features of every distinct card scan."""

    def __init__(self, catalog: dict) -> None:
        self.cards: list[dict] = []
        self.images: list[np.ndarray] = []
        self.keypoints: list = []
        sift = cv2.SIFT_create(nfeatures=1500)
        seen: set[str] = set()
        descriptors, owners = [], []
        for card in catalog["cards"]:
            image = cv2.imread(str(CARDS / card["image"]))
            if image is None:
                raise FileNotFoundError(card["image"])
            small = gray(image, 0)
            digest = hashlib.md5(cv2.resize(small, (64, 100)).tobytes()).hexdigest()
            if digest in seen:
                continue  # identical copy: same features
            seen.add(digest)
            kp, d = sift.detectAndCompute(small, None)
            self.cards.append(card)
            self.images.append(cv2.resize(image, (small.shape[1], small.shape[0]), interpolation=cv2.INTER_AREA))
            self.keypoints.append(kp)
            descriptors.append(d)
            owners += [len(self.cards) - 1] * len(d)
        self.owner = np.array(owners)
        self.offset = np.cumsum([0] + [len(d) for d in descriptors])
        self.matcher = cv2.FlannBasedMatcher({"algorithm": 1, "trees": 5}, {"checks": 64})
        self.matcher.add([np.vstack(descriptors).astype(np.float32)])
        self.matcher.train()
        # every copy of a card, also the identical ones dropped above
        self.all_cards = catalog["cards"]


def detect(refs: References, photo: np.ndarray) -> list[dict]:
    """Cards found in the photo, best first: card, homography (scan → photo), inliers."""
    g = gray(photo, PHOTO_SIDE)
    scale = PHOTO_SIDE / max(photo.shape[:2])
    kp, d = cv2.SIFT_create(nfeatures=20000).detectAndCompute(g, None)
    votes = defaultdict(list)
    for near in refs.matcher.knnMatch(d.astype(np.float32), k=3):
        for m in near:
            if m.distance < 220:
                votes[refs.owner[m.trainIdx]].append(m)
    found = []
    for i, matches in votes.items():
        if len(matches) < MIN_INLIERS:
            continue
        src = np.float32([refs.keypoints[i][m.trainIdx - refs.offset[i]].pt for m in matches])
        dst = np.float32([kp[m.queryIdx].pt for m in matches]) / scale
        H, mask = cv2.findHomography(src, dst, cv2.RANSAC, 8 / scale)
        if H is not None and int(mask.sum()) >= MIN_INLIERS and plausible(H, refs.images[i].shape):
            found.append({"index": i, "card": refs.cards[i], "H": H, "inliers": int(mask.sum())})
    return sorted(found, key=lambda f: -f["inliers"])


def plausible(H: np.ndarray, shape: tuple) -> bool:
    """The card maps to a convex quadrilateral of sane size."""
    h, w = shape[:2]
    quad = cv2.perspectiveTransform(np.float32([[[0, 0], [w, 0], [w, h], [0, h]]]), H)[0]
    if not cv2.isContourConvex(quad.astype(np.float32)):
        return False
    area = cv2.contourArea(quad)
    return area > 0.01 * w * h * 4


def centre(H: np.ndarray, shape: tuple) -> np.ndarray:
    h, w = shape[:2]
    return cv2.perspectiveTransform(np.float32([[[w / 2, h / 2]]]), H)[0, 0]


def ball_score(photo: np.ndarray, H: np.ndarray, ref: np.ndarray, position: str) -> float:
    """How well the ball icon of `ref` (a card scan) matches the photo where H puts that card.

    The icon of the scan is searched for in a wider window of the photo (the homography is a few
    pixels off), on the three Lab channels: sleeve glare washes the colours out but keeps the
    hue, which is what tells most balls apart.
    """
    h, w = ref.shape[:2]
    warped = cv2.warpPerspective(photo, np.linalg.inv(H), (w, h), flags=cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE)
    rw = crop(ref, position).shape[1]
    x0 = w - rw if position == "right" else 0
    y0 = h - h // 2 if position == "bottom" else 0
    cx, cy = round(x0 + rw - BALL_CENTER[0] * w), round(y0 + BALL_CENTER[1] * w)
    r, slack = round(0.08 * w), round(0.05 * w)
    template = cv2.cvtColor(ref[cy - r : cy + r, cx - r : cx + r], cv2.COLOR_BGR2LAB)
    pad = r + slack
    window = cv2.copyMakeBorder(warped, pad, pad, pad, pad, cv2.BORDER_REPLICATE)
    window = cv2.cvtColor(
        window[cy - r - slack + pad : cy + r + slack + pad, cx - r - slack + pad : cx + r + slack + pad],
        cv2.COLOR_BGR2LAB,
    )
    scores = sum(
        cv2.matchTemplate(window[..., c].astype(np.float32), template[..., c].astype(np.float32), cv2.TM_CCOEFF_NORMED)
        for c in range(3)
    )
    return float(scores.max() / 3)


def half(card: dict, position: str) -> dict | None:
    return card.get("tree") if position == "tree" else card.get("halves", {}).get(position)


def resolve(refs: References, photo: np.ndarray, det: dict, position: str) -> dict:
    """Species and ball of the half seen at `position`, among every card showing that species there."""
    seen = half(det["card"], position)
    if seen is None:
        return {"species": "?", "ball": "?", "card": det["card"]["id"]}
    scores = {}
    for i, card in enumerate(refs.cards):
        other = half(card, position)
        if other and other["species"] == seen["species"]:
            ball = other.get("ball") or NO_BALL
            score = ball_score(photo, det["H"], refs.images[i], position)
            if score > scores.get(ball, (-2, ""))[0]:
                scores[ball] = (score, card["id"])
    ranked = sorted(scores.items(), key=lambda kv: -kv[1][0])
    best_ball, (best, card_id) = ranked[0]
    margin = best - ranked[1][1][0] if len(ranked) > 1 else 1.0
    return {"species": seen["species"], "ball": best_ball, "card": card_id, "ball_margin": round(margin, 3)}


def label(refs: References, photo: np.ndarray) -> dict:
    found = detect(refs, photo)
    gyms = [f for f in found if f["card"]["kind"] == "tree"]
    if not gyms:
        return {"error": "no gym found"}
    gym = gyms[0]
    shape = refs.images[gym["index"]].shape
    h, w = shape[:2]
    inverse = np.linalg.inv(gym["H"])
    result = {"tree": resolve(refs, photo, gym, "tree"), "corners": corners(gym["H"], shape).round(1).tolist()}
    taken: dict[str, dict] = {}
    for f in found:
        if f is gym or f["card"]["kind"] == "tree":
            continue
        c = cv2.perspectiveTransform(centre(f["H"], refs.images[f["index"]].shape)[None, None], inverse)[0, 0]
        dx, dy = (c[0] - w / 2) / w, (c[1] - h / 2) / h
        for slot, (ex, ey) in SLOT_CENTRES.items():
            # a slot's card lies half under the Gym; anything else is a loose card on the table
            if np.hypot(dx - ex, dy - ey) > SLOT_TOLERANCE or half(f["card"], slot) is None:
                continue
            if slot not in taken or f["inliers"] > taken[slot]["inliers"]:
                taken[slot] = f
    for slot in SLOTS:
        result[slot] = resolve(refs, photo, taken[slot], slot) if slot in taken else {"species": EMPTY, "ball": NO_BALL}
        if slot in taken:
            result[slot]["inliers"] = taken[slot]["inliers"]
    result["tree"]["inliers"] = gym["inliers"]
    return result


def corners(H: np.ndarray, shape: tuple) -> np.ndarray:
    h, w = shape[:2]
    return cv2.perspectiveTransform(np.float32([[[0, 0], [w, 0], [w, h], [0, h]]]), H)[0]


def draw(photo: np.ndarray, result: dict) -> np.ndarray:
    out = photo.copy()
    s = 1400 / max(out.shape[:2])
    out = cv2.resize(out, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
    if "corners" in result:
        quad = (np.array(result["corners"]) * s).astype(np.int32)
        cv2.polylines(out, [quad], True, (0, 255, 0), 3)
        mid = quad.mean(axis=0)
        offsets = {
            "tree": (0, 0),
            "top": quad[0] + quad[1],
            "bottom": quad[2] + quad[3],
            "left": quad[0] + quad[3],
            "right": quad[1] + quad[2],
        }
        for pos, off in offsets.items():
            p = mid if pos == "tree" else off / 2 * 1.6 - mid * 0.6
            r = result[pos]
            text = f"{r['species']}/{r['ball']}"
            org = (int(p[0]) - 90, int(p[1]))
            cv2.putText(out, text, org, cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 0, 0), 5)
            cv2.putText(out, text, org, cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 255, 255), 2)
    return out


def main(argv: list[str] | None = None, photos: Path = PHOTOS) -> int:
    names = argv if argv else sorted(p.name for p in photos.glob("*.jpg"))
    refs = References(validate_catalog.load())
    path = photos / "labels.json"
    labels = json.loads(path.read_text()) if path.exists() else {}
    (photos / "review").mkdir(exist_ok=True)
    for name in names:
        photo = cv2.imread(str(photos / name))
        result = label(refs, photo)
        labels[name] = result
        cv2.imwrite(str(photos / "review" / name), draw(photo, result), [cv2.IMWRITE_JPEG_QUALITY, 80])
        summary = "  ".join(f"{p}={result[p]['species']}/{result[p]['ball']}" for p in ("tree", *SLOTS) if p in result)
        print(name, summary or result)
        path.write_text(json.dumps(labels, indent=1, ensure_ascii=False, sort_keys=True) + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
