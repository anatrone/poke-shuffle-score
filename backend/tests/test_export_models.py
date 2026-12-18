import json

import numpy as np

from pipeline import crop_halves
from pipeline import export_models as em
from pipeline import synth_dataset as synth


def fake_models(path, species_classes=("tree:x", "empty"), ball_classes=("heavy", "none")):
    path.mkdir()
    for name, classes, size in (("species", species_classes, 224), ("balls", ball_classes, 112)):
        (path / f"{name}.tflite").write_bytes(f"model {name}".encode())
        (path / f"{name}.json").write_text(json.dumps({"model": name, "input": size, "classes": list(classes)}))
    return path


def test_exports_models_classes_and_geometry(tmp_path):
    models = fake_models(tmp_path / "models")
    frontend = tmp_path / "frontend"
    assert em.main([], models=models, frontend=frontend) == 0
    assert (frontend / "assets" / "ml" / "species.tflite").read_bytes() == b"model species"
    assert (frontend / "assets" / "ml" / "balls.tflite").read_bytes() == b"model balls"
    info = json.loads((frontend / "src" / "recognition" / "model-info.json").read_text())
    assert info["species"] == {"input": 224, "classes": ["tree:x", "empty"]}
    assert info["balls"]["classes"] == ["heavy", "none"]
    assert info["frame"] == {"width": synth.FRAME_W, "height": synth.FRAME_H, "cardWidth": synth.CARD_W}
    assert info["regions"]["tree"] == list(synth.REGIONS["tree"])
    assert info["ball"] == {"center": list(crop_halves.BALL_CENTER), "patch": crop_halves.BALL_PATCH}
    assert (info["empty"], info["pokedex"], info["noBall"]) == ("empty", "pokedex", "none")


def test_needs_trained_models(tmp_path, capsys):
    assert em.main([], models=tmp_path, frontend=tmp_path / "frontend") == 1
    assert "pipeline.train" in capsys.readouterr().out
    assert not (tmp_path / "frontend").exists()


def test_parity_samples_the_python_inputs():
    samples = em.parity()
    frame = em.formula_frame()
    assert frame.shape == (synth.FRAME_H, synth.FRAME_W, 3)
    # the formula the app's test reproduces
    assert tuple(frame[10, 20]) == (
        (20 * 7 + 10 * 3) % 256,
        (20 * 20 + 10 * 5) % 256,
        ((20 // 8) * 31 + (10 // 8) * 17) % 256,
    )
    for model, size in (("species", synth.SPECIES_INPUT), ("balls", synth.BALL_INPUT)):
        assert set(samples[model]) == set(crop_halves.POSITIONS)
        for rows in samples[model].values():
            assert all(0 <= y < size and 0 <= x < size for y, x, *_ in rows)
    # a sample is the RGB pixel of the Python cut
    y, x, r, g, b = samples["species"]["tree"][5]
    expected = synth.species_input(synth.regions(frame[..., ::-1].copy())["tree"])[y, x][::-1]
    assert [r, g, b] == list(map(int, expected))


def test_committed_parity_matches(tmp_path):
    """frontend/src/recognition/parity.json is what export_models writes now."""
    committed = json.loads((em.FRONTEND / "src" / "recognition" / "parity.json").read_text())
    current = em.parity()
    for model in ("species", "balls"):
        for position, rows in current[model].items():
            a, b = np.array(committed[model][position]), np.array(rows)
            assert a.shape == b.shape
            assert (a[:, :2] == b[:, :2]).all()
            # OpenCV rounds a level differently on some CPUs (see export_app_icon.TOLERANCE)
            assert np.abs(a[:, 2:] - b[:, 2:]).max() <= 2
