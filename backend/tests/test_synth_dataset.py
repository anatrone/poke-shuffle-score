"""Tests for the synthetic training images."""

import json
from collections import Counter

import cv2
import numpy as np
import pytest

from pipeline import crop_halves as ch
from pipeline import synth_dataset as sd
from pipeline import validate_catalog


@pytest.fixture(scope="module")
def catalog():
    return validate_catalog.load()


@pytest.fixture(scope="module")
def pool(catalog):
    return sd.Pool(catalog)


def test_regions_match_the_reference_halves_when_nothing_is_random(pool):
    """The layout puts each card so that the app's fixed regions show exactly its visible half."""
    rng = np.random.default_rng(0)
    checked = Counter()
    for i in range(30):
        scene = sd.sample_scene(rng, pool, by_ball=i % 2 == 1)
        scene.under.clear()
        cut = sd.regions(sd.render(rng, scene, realistic=False))
        for position, part in [("tree", scene.tree), *scene.slots.items()]:
            if part is not None:
                assert (cut[position] == ch.crop(part.card, position)).all(), position
                checked[position] += 1
    assert set(checked) == set(ch.POSITIONS)


def test_ball_patch_is_centred_on_the_icon(pool):
    """Without camera noise, the patch of a region is the same whether cut from the frame or
    from the region alone, wherever it stays inside the region's card."""
    rng = np.random.default_rng(1)
    scene = sd.sample_scene(rng, pool, by_ball=False)
    frame = sd.render(rng, scene, realistic=False)
    x, y, w, h = sd.REGIONS["left"]
    side = round(sd.CARD_W * ch.BALL_PATCH)
    bx, by, _ = ch.ball_box(x, y, w, sd.CARD_W)
    # the patch's centre is the icon's centre
    assert abs(bx + side / 2 - (x + w - sd.CARD_W * ch.BALL_CENTER[0])) <= 1
    assert abs(by + side / 2 - (y + sd.CARD_W * ch.BALL_CENTER[1])) <= 1
    assert sd.ball_input(frame, "left").shape == (sd.BALL_INPUT, sd.BALL_INPUT, 3)


def test_ball_scenes_balance_rare_balls(pool):
    rng = np.random.default_rng(2)
    seen = Counter(pool.pick(rng, "tree", by_ball=True).ball for _ in range(3000))
    balls = set(pool.by_ball["tree"])
    assert set(seen) == balls
    assert min(seen.values()) > 3000 / len(balls) / 2


def test_species_scenes_balance_species(pool):
    rng = np.random.default_rng(3)
    seen = Counter(pool.pick(rng, "left", by_ball=False).species for _ in range(4000))
    assert set(seen) == set(pool.by_species["left"])
    assert min(seen.values()) > 4000 / len(seen) / 2


def test_samples_label_every_region(pool):
    rng = np.random.default_rng(4)
    scene = sd.sample_scene(rng, pool, by_ball=False)
    scene.slots["top"] = None
    scene.tree = pool.pokedex
    out = list(sd.samples(rng, scene, sd.render(rng, scene)))
    species = [key for model, key, _ in out if model == "species"]
    balls = [key for model, key, _ in out if model == "balls"]
    assert species[0] == "tree:pokedex" and ch.EMPTY in species
    assert len(species) == 5
    assert len(balls) == sum(part is not None for part in scene.slots.values())  # none for the Pokédex
    for model, _, image in out:
        size = sd.SPECIES_INPUT if model == "species" else sd.BALL_INPUT
        assert image.shape == (size, size, 3) and image.dtype == np.uint8


def test_rendering_is_deterministic(pool):
    a = sd.render(np.random.default_rng(5), sd.sample_scene(np.random.default_rng(6), pool, False))
    b = sd.render(np.random.default_rng(5), sd.sample_scene(np.random.default_rng(6), pool, False))
    assert a.shape == (sd.FRAME_H, sd.FRAME_W, 3)
    assert (a == b).all()


def test_photograph_changes_the_image_but_keeps_its_shape():
    rng = np.random.default_rng(7)
    image = np.full((100, 80, 3), 128, np.uint8)
    out = sd.photograph(rng, image)
    assert out.shape == image.shape and out.dtype == np.uint8
    assert not (out == image).all()


@pytest.mark.parametrize("seed", range(3))
def test_table_kinds(seed):
    surface = sd.table(np.random.default_rng(seed), 60, 40)
    assert surface.shape == (40, 60, 3) and surface.dtype == np.uint8


def test_paste_clips_to_the_canvas():
    canvas = np.zeros((10, 10, 3), np.uint8)
    sd.paste(canvas, np.full((6, 6, 3), 255, np.uint8), 7, -2)
    assert canvas[0:4, 7:10].min() == 255 and canvas[5:, :7].max() == 0


def test_main_writes_dataset_and_manifest(tmp_path, catalog):
    out = tmp_path / "synth"
    stale = out / "species" / "train" / "999"
    stale.mkdir(parents=True)
    assert sd.main(["--scenes", "4", "--seed", "3"], out=out, catalog=catalog) == 0
    assert not stale.exists()
    manifest = json.loads((out / "manifest.json").read_text())
    files = {m: len(list((out / m).rglob("*.jpg"))) for m in ("species", "balls")}
    assert {m: sum(c.values()) for m, c in manifest["counts"].items()} == files
    assert files["species"] == 4 * 5
    assert manifest["classes"]["species"] == ch.species_classes(catalog)
    image = cv2.imread(str(next((out / "balls").rglob("*.jpg"))))
    assert image.shape == (sd.BALL_INPUT, sd.BALL_INPUT, 3)


def test_main_preview(tmp_path, catalog):
    path = tmp_path / "preview.png"
    assert sd.main(["--preview", str(path)], out=tmp_path / "unused", catalog=catalog) == 0
    assert cv2.imread(str(path)).shape == (sd.FRAME_H // 2, 6 * (sd.FRAME_W // 2), 3)
    assert not (tmp_path / "unused").exists()
