"""Tests for the reference crops of the recognition models."""

import json
from collections import defaultdict

import numpy as np
import pytest

from pipeline import crop_halves as ch
from pipeline import validate_catalog


@pytest.fixture(scope="module")
def catalog():
    return validate_catalog.load()


@pytest.fixture(scope="module")
def all_regions(catalog):
    return list(ch.regions(catalog))


@pytest.mark.parametrize(
    ("position", "shape"),
    [("tree", (870, 560)), ("top", (435, 560)), ("bottom", (435, 560)), ("left", (870, 280)), ("right", (870, 280))],
)
def test_crop_keeps_the_visible_part(position, shape):
    card = np.arange(870 * 560 * 3, dtype=np.uint32).reshape(870, 560, 3)
    part = ch.crop(card, position)
    assert part.shape[:2] == shape
    corner = {"tree": (0, 0), "top": (0, 0), "bottom": (435, 0), "left": (0, 0), "right": (0, 280)}[position]
    assert (part[0, 0] == card[corner]).all()


def test_crop_rejects_unknown_position():
    with pytest.raises(ValueError, match="unknown position"):
        ch.crop(np.zeros((10, 10, 3)), "middle")


def test_one_region_per_printed_half_plus_the_card_back(catalog, all_regions):
    trees = sum(1 for c in catalog["cards"] if c["kind"] == "tree")
    split = len(catalog["cards"]) - trees
    assert len(all_regions) == trees + 2 * split + 1
    assert all_regions[-1].species == ch.POKEDEX


def test_species_classes(catalog):
    classes = ch.species_classes(catalog)
    assert len(classes) == len(set(classes)) == 182
    assert classes[-2:] == ["tree:pokedex", "empty"]
    assert "top:spearow" in classes and "bottom:tangela" in classes and "tree:azalea" in classes


def test_ball_classes():
    assert ch.ball_classes() == sorted(validate_catalog.BALLS) + ["none"]


def test_card_index_covers_every_half_once(catalog):
    index = ch.card_index(catalog)
    assert sum(len(ids) for ids in index.values()) == sum(
        1 if c["kind"] == "tree" else 2 for c in catalog["cards"]
    )
    assert index["top:spearow@dive"] == ["114"]
    assert index["tree:secret@none"]


def test_copies_of_a_class_are_identical(all_regions):
    """Why species + ball is enough: copies sharing them look the same in that region."""
    seen: dict[tuple, np.ndarray] = {}
    for r in all_regions:
        key = (r.position, r.species, r.ball)
        if key in seen:
            assert np.abs(seen[key].astype(int) - r.image.astype(int)).mean() < 1
        else:
            seen[key] = r.image


def test_balls_differ_inside_the_ball_patch(all_regions):
    """Same species, different ball: the ball patch always changes. Other pixels may change too:
    many cards print their ball a second time (by the name, or in the scoring text), and a few
    species have more than one art (Electabuzz)."""
    by_species = defaultdict(list)
    for r in all_regions:
        by_species[(r.position, r.species)].append(r)
    pairs = 0
    for regions in by_species.values():
        balls = {r.ball: r for r in regions}
        if len(balls) < 2:
            continue
        a, b = list(balls.values())[:2]
        changed = np.abs(a.image.astype(int) - b.image.astype(int)).sum(axis=2) > 60
        card_width = a.image.shape[1] * (2 if a.position in ("left", "right") else 1)
        side = round(card_width * ch.BALL_PATCH)
        inside = changed[:side, a.image.shape[1] - side :].sum()
        assert inside > 0.2 * side * side, (a.position, a.species)
        pairs += 1
    assert pairs > 50


def test_ball_patch_is_a_square_in_the_top_right_corner():
    region = np.zeros((870, 280, 3), np.uint8)
    region[0, -1] = 255
    patch = ch.ball_patch(region, card_width=560)
    assert patch.shape[:2] == (101, 101)
    assert patch[0, -1].max() == 255


def test_main_writes_crops_and_labels(tmp_path, catalog):
    small = {**catalog, "cards": [c for c in catalog["cards"] if c["id"] in ("114", "070", "b01")]}
    stale = tmp_path / "species" / "top" / "removed"
    stale.mkdir(parents=True)
    assert ch.main([], out=tmp_path, catalog=small) == 0
    assert not stale.exists()
    assert (tmp_path / "species" / "top" / "spearow" / "114.png").exists()
    assert (tmp_path / "species" / "tree" / "pokedex" / "back.png").exists()
    assert (tmp_path / "balls" / "dive" / "top-114.png").exists()
    assert not (tmp_path / "balls" / "none").exists()  # the card back has no ball
    labels = json.loads((tmp_path / "labels.json").read_text())
    assert labels["species"][-1] == "empty"
    assert labels["cards"]["left:diglett@level"] == ["070"]


def test_missing_image(tmp_path):
    with pytest.raises(FileNotFoundError):
        ch.load(tmp_path / "nope.png")
