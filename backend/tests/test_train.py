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


def test_tflite_model_runs_on_xnnpack_with_uint8_io(tiny_synth):
    """The app runs the model on TFLite's default CPU delegate (XNNPACK)."""
    model, _ = train.build(5, 64, weights=None)
    ds = train.dataset(*train.split_files(tiny_synth, "balls", "train"), 64, shuffle=False)
    interpreter = tf.lite.Interpreter(model_content=train.to_tflite(model, ds))
    interpreter.allocate_tensors()  # raises if XNNPACK can't take the graph
    detail = interpreter.get_input_details()[0]
    assert detail["dtype"] == np.uint8 and list(detail["shape"]) == [1, 64, 64, 3]
    assert interpreter.get_output_details()[0]["dtype"] == np.uint8


def test_train_writes_models_and_report(tiny_synth, tmp_path):
    report = train.train("balls", tiny_synth, tmp_path, epochs=(1, 1), weights=None)
    for suffix in ("keras", "tflite", "json"):
        assert (tmp_path / f"balls.{suffix}").exists()
    saved = json.loads((tmp_path / "balls.json").read_text())
    assert saved == report
    assert saved["input"] == synth_dataset.BALL_INPUT
    assert saved["classes"][-1] == "none"
    assert 0 <= saved["val_accuracy"]["tflite"] <= 1
