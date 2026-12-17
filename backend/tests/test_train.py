"""Tests for model training. The TensorFlow parts are skipped unless the `train` extra is
installed (uv sync --extra train); CI runs only the rest."""

import json

import cv2
import numpy as np
import pytest

from pipeline import synth_dataset, train


def write_split(root, model, split, labels):
    for i, label in enumerate(labels):
        folder = root / model / split / f"{label:03d}"
        folder.mkdir(parents=True, exist_ok=True)
        cv2.imwrite(str(folder / f"{i:07d}.jpg"), np.full((8, 8, 3), label * 40, np.uint8))


def test_split_files_reads_the_class_from_the_folder(tmp_path):
    write_split(tmp_path, "species", "val", [0, 3, 3])  # classes 1 and 2 are missing
    (tmp_path / "species" / "val" / "notes.txt").write_text("ignored")
    paths, labels = train.split_files(tmp_path, "species", "val")
    assert labels == [0, 3, 3]
    assert all(p.endswith(".jpg") for p in paths)
    assert train.split_files(tmp_path, "species", "train") == ([], [])


def test_main_needs_a_dataset(tmp_path, capsys):
    assert train.main([], synth=tmp_path, out=tmp_path / "models") == 1
    assert "synth_dataset" in capsys.readouterr().out


tf = pytest.importorskip("tensorflow")


@pytest.fixture(scope="module")
def tiny_synth(tmp_path_factory):
    out = tmp_path_factory.mktemp("synth")
    synth_dataset.main(["--scenes", "30", "--seed", "2"], out=out)
    assert train.split_files(out, "balls", "val")[0], "the tiny dataset needs validation images"
    return out


def test_tflite_model_takes_camera_pixels_and_matches_keras():
    """uint8 RGB in, scores out, on TFLite's default CPU delegate (XNNPACK), as in the app."""
    model, _ = train.build(5, 64, weights=None)
    interpreter = tf.lite.Interpreter(model_content=train.to_tflite(model))
    interpreter.allocate_tensors()  # raises if XNNPACK can't take the graph
    detail = interpreter.get_input_details()[0]
    assert detail["dtype"] == np.uint8 and list(detail["shape"]) == [1, 64, 64, 3]
    pixels = np.random.default_rng(0).integers(0, 256, (1, 64, 64, 3), dtype=np.uint8)
    interpreter.set_tensor(detail["index"], pixels)
    interpreter.invoke()
    scores = interpreter.get_tensor(interpreter.get_output_details()[0]["index"])[0]
    expected = model(pixels.astype(np.float32), training=False).numpy()[0]
    assert np.abs(scores - expected).max() < 0.02  # float16 weights


def test_train_writes_models_and_report(tiny_synth, tmp_path):
    report = train.train("balls", tiny_synth, tmp_path, epochs=(1, 1), weights=None)
    for suffix in ("keras", "tflite", "json"):
        assert (tmp_path / f"balls.{suffix}").exists()
    saved = json.loads((tmp_path / "balls.json").read_text())
    assert saved == report
    assert saved["input"] == synth_dataset.BALL_INPUT
    assert saved["classes"][-1] == "none"
    assert 0 <= saved["val_accuracy"]["tflite"] <= 1
