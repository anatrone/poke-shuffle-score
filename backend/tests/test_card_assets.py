"""Sanity checks for the card image folder layout and naming convention."""

import re
from pathlib import Path

CARDS = Path(__file__).resolve().parents[1] / "assets" / "cards"
KINDS = {"trees", "vertical", "horizontal", "other"}
EXPANSIONS = {
    "base",
    "expansion_johto_league",
    "expansion_hoenn_league",
    "expansion_sinnoh_league",
    "promotional_cards",
}
NAME = re.compile(r"^pokemon_shuffle_card_(\d{3}|[ab]\d{2}|p\d{3}|es\d{2}|pc\d{2})(_v\d+)?\.png$")


def card_files() -> list[Path]:
    return sorted(CARDS.rglob("*.png"))


def test_cards_exist():
    assert card_files(), "no card images found"


def test_folder_layout():
    for f in card_files():
        kind, expansion = f.relative_to(CARDS).parts[:2]
        assert kind in KINDS, f
        assert expansion in EXPANSIONS, f


def test_file_names_follow_convention():
    bad = [f.name for f in card_files() if not NAME.match(f.name)]
    assert not bad, f"invalid names: {bad}"


def test_card_codes_are_unique():
    names = [f.name for f in card_files()]
    assert len(names) == len(set(names))
