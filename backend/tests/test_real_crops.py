"""Tests for the training images cut from the real photos."""

import json

import cv2
import numpy as np

from pipeline import real_crops as rc
from pipeline import synth_dataset as sd
from pipeline.crop_halves import EMPTY, NO_BALL, POSITIONS


def label(gym: str, top: str = EMPTY) -> dict:
    """A photo's label: the Gym card, a Pokémon on top (or nothing), the rest empty."""
    x, y, w, h = sd.REGIONS["tree"]
    out = {
        "corners": [[x, y], [x + w, y], [x + w, y + h], [x, y + h]],
        "tree": {"card": gym, "species": "viridian", "ball": "heavy"},
    }
    for p in POSITIONS[1:]:
        out[p] = {"species": EMPTY, "ball": NO_BALL}
    if top != EMPTY:
        out["top"] = {"card": "114", "species": top, "ball": "level"}
    return out


def test_folds_keep_a_gym_together_and_come_out_even():
    labels = {
        f"{gym}-{i}.jpg": label(gym)
        for gym, count in [("a", 6), ("b", 4), ("c", 3), ("d", 3), ("e", 2)]
        for i in range(count)
    }
    of = rc.folds(labels)
    assert set(of) == {"a", "b", "c", "d", "e"}
    sizes = [len(rc.held_out(labels, f)) for f in range(rc.FOLDS)]
    assert sorted(sizes) == [6, 6, 6]
    # every photo of a Gym is in its Gym's fold, and the split is the same on every run
    for fold in range(rc.FOLDS):
        assert {rc.gym(lab) for lab in rc.held_out(labels, fold).values()} == {g for g, f in of.items() if f == fold}
    assert rc.folds(dict(reversed(labels.items()))) == of
    assert rc.held_out(labels, None) == {}


def test_usable_skips_photos_the_labelling_could_not_place():
    labels = {"ok.jpg": label("a"), "lost.jpg": {"error": "no Gym found"}}
    assert list(rc.usable(labels)) == ["ok.jpg"]


def write_dataset(tmp_path):
    photos, synth = tmp_path / "photos", tmp_path / "synth"
    photos.mkdir()
    rng = np.random.default_rng(0)
    for name in ("a.jpg", "b.jpg"):
        cv2.imwrite(str(photos / name), rng.integers(0, 255, (sd.FRAME_H, sd.FRAME_W, 3), dtype=np.uint8))
    classes = {"species": [EMPTY, "tree:viridian", "top:spearow"], "balls": ["heavy", "level"]}
    synth.mkdir()
    (synth / "manifest.json").write_text(json.dumps({"classes": classes}))
    return photos, synth, {"a.jpg": label("g1", "spearow"), "b.jpg": label("g2")}


def test_generate_writes_each_region_and_ball_into_its_class_folder(tmp_path):
    photos, synth, labels = write_dataset(tmp_path)
    written = rc.generate(labels, photos, synth, copies=2, seed=0)
    # 2 photos x 2 copies x 5 regions; balls only where a ball is asked: 2 Gyms and 1 Spearow, twice
    assert written == {"species": 20, "balls": 6}
    species = {f.name: len(list(f.glob("real_*.jpg"))) for f in (synth / "species" / "train").iterdir()}
    assert species == {"000": 14, "001": 4, "002": 2}  # empty, Gym, Spearow
    balls = {f.name: len(list(f.glob("real_*.jpg"))) for f in (synth / "balls" / "train").iterdir()}
    assert balls == {"000": 4, "001": 2}  # heavy (the Gyms), level (Spearow)
    image = cv2.imread(str(next((synth / "species" / "train" / "001").glob("*.jpg"))))
    assert image.shape[:2] == (sd.SPECIES_INPUT, sd.SPECIES_INPUT)


def test_a_fold_leaves_its_photos_out_and_a_new_run_replaces_the_old_crops(tmp_path):
    photos, synth, labels = write_dataset(tmp_path)
    rc.generate(labels, photos, synth, copies=1, seed=0)
    synthetic = synth / "species" / "train" / "000" / "scene_1.jpg"
    cv2.imwrite(str(synthetic), np.zeros((8, 8, 3), np.uint8))
    assert rc.clear(synth) == 10 + 3
    assert synthetic.exists()  # synthetic images stay
    fold = rc.folds(labels)["g1"]
    written = rc.generate(labels, photos, synth, copies=1, seed=0, fold=fold)
    assert written == {"species": 5, "balls": 1}  # only b.jpg
    assert not list(synth.glob("*/train/*/real_a_*.jpg"))
