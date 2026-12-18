"""Tests for the evaluation on real photos. The model run needs TensorFlow and trained models."""

import json

import cv2
import numpy as np
import pytest

from pipeline import evaluate as ev
from pipeline import synth_dataset as sd


def test_guide_frame_puts_the_gym_on_its_region():
    """A frame turned and enlarged into a "photo" comes back when the Gym's corners are given."""
    rng = np.random.default_rng(0)
    frame = rng.integers(0, 255, (sd.FRAME_H, sd.FRAME_W, 3), dtype=np.uint8)
    frame = cv2.GaussianBlur(frame, (15, 15), 0)  # smooth, so resampling changes little
    photo = cv2.rotate(cv2.resize(frame, None, fx=2, fy=2, interpolation=cv2.INTER_LINEAR), cv2.ROTATE_180)
    x, y, w, h = sd.REGIONS["tree"]
    H2, W2 = photo.shape[:2]
    # the Gym's corners in the card's own order (TL, TR, BR, BL), seen in the turned photo
    # pixel centres: x in the frame is 2x + 0.5 in the photo, W2 - 2x - 0.5 once turned
    corners = [[W2 - 2 * px - 0.5, H2 - 2 * py - 0.5] for px, py in [(x, y), (x + w, y), (x + w, y + h), (x, y + h)]]
    back = ev.guide_frame(photo, corners)
    inner = (slice(20, -20), slice(20, -20))
    assert np.abs(back[inner].astype(int) - frame[inner].astype(int)).mean() < 2


def test_guide_frame_jitter_moves_the_gym():
    photo = np.zeros((1000, 800, 3), np.uint8)
    x, y, w, h = sd.REGIONS["tree"]
    corners = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]
    photo[y : y + h, x : x + w] = 255
    shift = np.full((4, 2), 10.0)
    moved = ev.guide_frame(photo, corners, shift)
    assert moved[y + 5, x + 5].max() == 0 and moved[y + 15, x + 15].min() == 255


@pytest.mark.parametrize(
    ("position", "part", "want"),
    [
        ("tree", {"species": "viridian", "ball": "heavy"}, ("tree:viridian", "heavy")),
        ("tree", {"species": "pokedex", "ball": "none"}, ("tree:pokedex", None)),
        ("top", {"species": "spearow", "ball": "heavy"}, ("top:spearow", "heavy")),
        ("left", {"species": "empty", "ball": "none"}, ("empty", None)),
        ("right", {"species": "mew", "ball": None}, ("right:mew", "none")),
    ],
)
def test_expected_classes(position, part, want):
    assert ev.expected({position: part}, position) == want


def test_report_counts_per_position_and_lists_mistakes(capsys):
    results = [
        ("species", "tree", "a.jpg", "tree:x", "tree:x", 0.99),
        ("species", "top", "a.jpg", "top:y", "top:z", 0.95),
        ("balls", "tree", "a.jpg", "heavy", "heavy", 0.5),
    ]
    summary = ev.report(results)
    assert summary == {"species": {"tree": 1.0, "all": 0.5, "top": 0.0}, "balls": {"tree": 1.0, "all": 1.0}}
    out = capsys.readouterr().out
    assert "a.jpg top" in out and "want top:y" in out
    assert "species: 1/2 right when confidence >= 0.9" in out


def test_main_needs_labels(tmp_path, capsys):
    assert ev.main([], photos=tmp_path) == 1
    assert "label_photos" in capsys.readouterr().out


def test_evaluate_runs_the_models_on_the_cut_regions(tmp_path):
    """With stand-in models that always answer the same, accuracy follows the labels."""

    class Fixed:
        def __init__(self, answer):
            self.answer, self.seen = answer, []

        def predict(self, image):
            self.seen.append(image.shape)
            return self.answer, 1.0

    photo = np.full((900, 600, 3), 80, np.uint8)
    cv2.imwrite(str(tmp_path / "a.jpg"), photo)
    x, y, w, h = sd.REGIONS["tree"]
    label = {
        "corners": [[x, y], [x + w, y], [x + w, y + h], [x, y + h]],
        "tree": {"species": "viridian", "ball": "heavy"},
        **{p: {"species": "empty", "ball": "none"} for p in ("top", "bottom", "left", "right")},
    }
    species, balls = Fixed("empty"), Fixed("heavy")
    results = ev.evaluate(
        {"a.jpg": label, "b.jpg": {"error": "no gym found"}}, tmp_path, species, balls, 0, 0, tmp_path / "s"
    )
    assert [(r[0], r[1], r[3] == r[4]) for r in results] == [
        ("species", "tree", False),
        ("balls", "tree", True),
        *[("species", p, True) for p in ("top", "bottom", "left", "right")],
    ]
    assert set(species.seen) == {(sd.SPECIES_INPUT, sd.SPECIES_INPUT, 3)}
    assert balls.seen == [(sd.BALL_INPUT, sd.BALL_INPUT, 3)]
    assert (tmp_path / "s" / "a.jpg").exists()


def test_tflite_model_wrapper(tmp_path):
    tf = pytest.importorskip("tensorflow")
    inputs = tf.keras.Input((4, 4, 3), dtype="uint8")
    x = tf.keras.layers.Lambda(lambda t: tf.cast(t, tf.float32))(inputs)
    x = tf.keras.layers.GlobalAveragePooling2D()(x)
    model = tf.keras.Model(inputs, tf.keras.layers.Dense(2, activation="softmax")(x))
    (tmp_path / "m.tflite").write_bytes(tf.lite.TFLiteConverter.from_keras_model(model).convert())
    (tmp_path / "m.json").write_text(json.dumps({"classes": ["a", "b"]}))
    label, confidence = ev.Model(tmp_path / "m").predict(np.zeros((4, 4, 3), np.uint8))
    assert label in {"a", "b"} and 0.5 <= confidence <= 1
