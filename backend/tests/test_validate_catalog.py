"""Tests for the card catalog and its validator."""

import copy
from pathlib import Path

import pytest

from pipeline import validate_catalog as vc


@pytest.fixture(scope="module")
def catalog():
    return vc.load()


def test_real_catalog_is_valid(catalog):
    assert vc.validate(catalog) == []


def test_main_returns_zero_for_real_catalog(capsys):
    assert vc.main([]) == 0
    assert "OK" in capsys.readouterr().out


def test_main_returns_one_for_broken_catalog(tmp_path, catalog, capsys):
    broken = copy.deepcopy(catalog)
    broken["cards"].pop()
    path = tmp_path / "cards.yaml"
    path.write_text(vc.yaml.safe_dump(broken, allow_unicode=True), encoding="utf-8")
    assert vc.main([str(path)]) == 1
    assert "image without catalog entry" in capsys.readouterr().out


def test_every_card_image_is_catalogued(catalog):
    total = len(catalog["cards"]) + len(catalog["other_cards"])
    assert total == len(list(vc.CARDS_DIR.rglob("*.png"))) == 273


def test_known_card_contents(catalog):
    cards = {c["id"]: c for c in catalog["cards"]}
    assert cards["001"]["tree"] == {"species": "vermilion", "ball": "level"}
    assert cards["p012"]["halves"]["bottom"]["species"] == "sunflora"
    assert cards["p012_v1"]["halves"]["bottom"]["species"] == "sunflora"
    assert catalog["species"]["diglett"]["printed_count"] == 11


def test_missing_image_is_reported(catalog, tmp_path):
    (tmp_path / "trees").mkdir()
    errors = vc.validate_cards(catalog, tmp_path)
    assert any(e.startswith("catalog entry without image") for e in errors)


def test_duplicate_card_id_is_reported(catalog):
    broken = copy.deepcopy(catalog)
    broken["cards"].append(copy.deepcopy(broken["cards"][0]))
    assert any("appears 2 times" in e for e in vc.validate_cards(broken))


def test_wrong_half_positions_are_reported(catalog):
    broken = copy.deepcopy(catalog)
    card = next(c for c in broken["cards"] if c["kind"] == "vertical")
    card["halves"]["left"] = card["halves"].pop("top")
    assert any("needs halves" in e for e in vc.validate_cards(broken))


def test_pokemon_on_tree_card_is_reported(catalog):
    broken = copy.deepcopy(catalog)
    tree = next(c for c in broken["cards"] if c["kind"] == "tree")
    tree["tree"]["species"] = "diglett"
    assert any("does not fit a tree card" in e for e in vc.validate_cards(broken))


def test_unknown_species_and_ball_are_reported(catalog):
    broken = copy.deepcopy(catalog)
    card = next(c for c in broken["cards"] if c["kind"] == "horizontal")
    card["halves"]["left"] = {"species": "missingno", "ball": "ultra"}
    errors = vc.validate_cards(broken)
    assert any("unknown species" in e for e in errors)
    assert any("unknown ball" in e for e in errors)


def test_bad_card_kinds_are_reported(catalog):
    broken = copy.deepcopy(catalog)
    broken["cards"][0]["kind"] = "diagonal"
    broken["other_cards"][0]["kind"] = "item"
    pc = next(c for c in broken["other_cards"] if c["kind"] == "pokecentro")
    pc["scoring"] = {}
    errors = vc.validate_cards(broken)
    assert any("bad kind 'diagonal'" in e for e in errors)
    assert any("bad kind 'item'" in e for e in errors)
    assert any("pokecentro without per_card" in e for e in errors)


def test_count_mismatch_is_reported(catalog):
    broken = copy.deepcopy(catalog)
    broken["species"]["diglett"]["printed_count"] = 12
    assert vc.validate_counts(broken) == ["species diglett: printed count 12, found on 11 card halves"]


def test_species_field_problems_are_reported(catalog):
    broken = copy.deepcopy(catalog)
    s = broken["species"]["diglett"]
    s["kind"] = "item"
    s["expansion"] = "galar"
    s["types"] = ["gelo"]
    s["counts_as"] = "Missingno"
    s["allows_stack"] = "color:red"
    del s["cost"]
    broken["species"]["vermilion"]["gym"] = "nowhere"
    broken["species"]["arena_fogo"]["arena"] = "gelo"
    broken["species"]["abra"]["types"] = []
    errors = "\n".join(vc.validate_species(broken))
    for fragment in (
        "missing cost",
        "bad kind",
        "bad expansion",
        "unknown types",
        "counts_as unknown",
        "unknown selector",
        "unknown gym",
        "unknown arena",
        "pokemon without types",
    ):
        assert fragment in errors


@pytest.mark.parametrize(
    ("rule", "fragment"),
    [
        ({"type": "teleport"}, "unknown rule"),
        ({"type": "fixed"}, "needs fields"),
        ({"type": "fixed", "points": "3"}, "must be an integer"),
        ({"type": "per", "of": ["type:gelo"], "points": 1}, "unknown value"),
        ({"type": "per", "of": [3], "points": 1}, "must be a string"),
        ({"type": "set_table", "of": ["name:Lapras"], "table": [1, "x"]}, "list of integers"),
        ({"type": "range_table", "of": ["gyms"], "ranges": [{"min": 0}]}, "bad range"),
    ],
)
def test_rule_problems_are_reported(rule, fragment):
    assert any(fragment in e for e in vc.check_rule(rule, {"Lapras"}))


def test_valid_selectors():
    names = {"Diglett"}
    for sel in (
        "gyms",
        "type:fogo",
        "ball:same_as_self",
        "gym:pewter",
        "expansion:hoenn",
        "slot:bottom",
        "name:Diglett",
    ):
        assert vc.check_selector(sel, names) is None, sel


def test_catalog_path_points_into_backend():
    assert vc.CATALOG == Path(__file__).resolve().parents[1] / "catalog" / "cards.yaml"
