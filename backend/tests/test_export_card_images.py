"""Tests for the card image export to the app."""

import cv2
import pytest

from pipeline import export_card_images as eci
from pipeline import validate_catalog


def test_committed_images_are_up_to_date():
    assert eci.main(["--check"]) == 0


def test_index_lists_every_card_and_manual_image():
    index = eci.render_index(validate_catalog.load())
    assert index.count("require('../../assets/cards/") == 273
    assert "'p012_v1': require('../../assets/cards/p012_v1.webp')," in index
    assert "disclaimer: require('../../assets/manual/disclaimer.webp') as number," in index
    assert "back: require('../../assets/manual/back.webp') as number," in index


@pytest.fixture
def small_catalog(monkeypatch):
    full = validate_catalog.load()
    small = {**full, "cards": full["cards"][:2], "other_cards": full["other_cards"][:1]}
    monkeypatch.setattr(validate_catalog, "load", lambda: small)
    return small


def test_export_then_check(tmp_path, small_catalog, capsys):
    assert eci.main(["--check"], frontend=tmp_path) == 1
    assert "missing" in capsys.readouterr().out
    assert eci.main([], frontend=tmp_path) == 0
    assert eci.main(["--check"], frontend=tmp_path) == 0
    image = cv2.imread(str(tmp_path / "assets" / "cards" / f"{small_catalog['cards'][0]['id']}.webp"))
    assert image.shape[1] == eci.CARD_WIDTH
    (tmp_path / "src" / "catalog" / "images.ts").write_text("stale", encoding="utf-8")
    assert eci.main(["--check"], frontend=tmp_path) == 1
    assert "out of date" in capsys.readouterr().out


def test_write_webp_upscales_and_rejects_missing(tmp_path):
    src = validate_catalog.CARDS_DIR / validate_catalog.load()["cards"][0]["image"]
    eci.write_webp(src, tmp_path / "big.webp", 700)
    assert cv2.imread(str(tmp_path / "big.webp")).shape[1] == 700
    with pytest.raises(FileNotFoundError):
        eci.write_webp(tmp_path / "nope.png", tmp_path / "x.webp", 100)
