"""Tests for the answer key of the test photos, on a synthetic photo of a known scene."""

import json

import cv2
import numpy as np
import pytest

from pipeline import label_photos as lp
from pipeline import synth_dataset as sd
from pipeline import validate_catalog

# A Gym and its four slots, as in one of the real test photos. Every copy of these species
# (other Pokéballs) is in the references too, so the ball has to be told apart.
SCENE = {"tree": "viridian", "top": "spearow", "bottom": "exeggcute", "left": "rhyhorn", "right": "cubone"}


@pytest.fixture(scope="module")
def catalog():
    full = validate_catalog.load()

    def shows(card):
        parts = {"tree": card["tree"]} if card["kind"] == "tree" else card["halves"]
        return any(parts.get(pos, {}).get("species") == species for pos, species in SCENE.items())

    return {**full, "cards": [c for c in full["cards"] if shows(c)]}


@pytest.fixture(scope="module")
def refs(catalog):
    return lp.References(catalog)


def scene_photo(catalog, balls: dict[str, str], empty: str | None = None) -> np.ndarray:
    """The scene laid out exactly, enlarged, turned a quarter and put on a table."""
    pool = sd.Pool(catalog)
    parts = {}
    for position, species in SCENE.items():
        copies = pool.by_species[position][species]
        parts[position] = next(p for p in copies if p.ball == balls[position])
    slots = {p: (None if p == empty else parts[p]) for p in ("top", "bottom", "left", "right")}
    frame = sd.render(np.random.default_rng(0), sd.Scene(parts["tree"], slots, {}), realistic=False)
    frame = cv2.resize(frame, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)
    frame = cv2.rotate(frame, cv2.ROTATE_90_CLOCKWISE)
    table = np.full((frame.shape[0] + 400, frame.shape[1] + 400, 3), 40, np.uint8)
    table[200:-200, 200:-200] = frame
    return table


def available_balls(catalog, position, species):
    balls = set()
    for card in catalog["cards"]:
        part = card.get("tree") if position == "tree" else card.get("halves", {}).get(position)
        if part and part["species"] == species:
            balls.add(part.get("ball") or "none")
    return sorted(balls)


def test_labels_the_gym_and_its_slots(catalog, refs):
    # the second ball of each species, so that the first one is a wrong candidate
    balls = {pos: available_balls(catalog, pos, sp)[-1] for pos, sp in SCENE.items()}
    result = lp.label(refs, scene_photo(catalog, balls, empty="left"))
    for position, species in SCENE.items():
        if position == "left":
            assert result["left"] == {"species": "empty", "ball": "none"}
        else:
            assert (result[position]["species"], result[position]["ball"]) == (species, balls[position]), position


def test_gym_corners_follow_the_card_turned_a_quarter(catalog, refs):
    balls = {pos: available_balls(catalog, pos, sp)[0] for pos, sp in SCENE.items()}
    photo = scene_photo(catalog, balls)
    result = lp.label(refs, photo)
    tl, tr, br, bl = np.array(result["corners"])
    # turned clockwise: the card's top edge runs down the photo's right side
    assert tr[1] > tl[1] + 300 and abs(tr[0] - tl[0]) < 15
    assert bl[0] < tl[0] - 300
    # the corners are where the Gym was drawn: 2x scale, rotated, 200 px of table
    x, y, w, h = sd.REGIONS["tree"]
    height = sd.FRAME_H * 2
    expected_tl = (200 + height - 1 - 2 * y, 200 + 2 * x)
    assert np.allclose(tl, expected_tl, atol=6)


def test_reports_a_photo_without_gym(refs):
    assert lp.label(refs, np.full((600, 800, 3), 40, np.uint8)) == {"error": "no gym found"}


def test_main_writes_labels_and_review(tmp_path, catalog, monkeypatch):
    balls = {pos: available_balls(catalog, pos, sp)[0] for pos, sp in SCENE.items()}
    cv2.imwrite(str(tmp_path / "a.jpg"), scene_photo(catalog, balls), [cv2.IMWRITE_JPEG_QUALITY, 95])
    monkeypatch.setattr(lp.validate_catalog, "load", lambda: catalog)
    assert lp.main([], photos=tmp_path) == 0
    labels = json.loads((tmp_path / "labels.json").read_text())
    assert labels["a.jpg"]["tree"]["species"] == "viridian"
    assert (tmp_path / "review" / "a.jpg").exists()
