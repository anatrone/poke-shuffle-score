import json

import cv2
import numpy as np
import pytest

from pipeline import export_splash as splash


@pytest.fixture(scope="module")
def art():
    return splash.load()


@pytest.fixture(scope="module")
def layers(art):
    return splash.render(art)


def test_committed_layers_are_up_to_date():
    assert splash.main(["--check"]) == 0


def test_art_fades_out_at_its_edges_and_keeps_the_logo(layers):
    art = layers["art.webp"]
    assert art.shape == (splash.BOTTOM * splash.ART_SCALE, 1000 * splash.ART_SCALE, 4)
    alpha = art[..., 3]
    assert alpha[0].max() == 0 and alpha[-1].max() == 0
    assert alpha[:, 0].max() == 0 and alpha[:, -1].max() == 0
    x0, y0, x1, y1 = (v * splash.ART_SCALE for v in splash.LOGO)
    assert (alpha[y0:y1, x0:x1] == 255).all()


def test_art_stops_above_the_disclaimer(layers):
    # the art's own notice (bottom left) would be cut by the frame; it is shown whole as the badge
    assert layers["art.webp"].shape[0] / splash.ART_SCALE <= splash.BADGE[1]


def test_badge_is_the_notice_with_round_corners(layers):
    badge = layers["badge.webp"]
    x0, y0, x1, y1 = splash.BADGE
    assert badge.shape == ((y1 - y0) * splash.BADGE_SCALE, (x1 - x0) * splash.BADGE_SCALE, 4)
    assert badge[0, 0, 3] == 0 and badge[-1, -1, 3] == 0
    assert badge[badge.shape[0] // 2, badge.shape[1] // 2, 3] == 255


def test_background_has_no_logo_and_fades_to_the_native_colour(layers):
    bg = layers["background.jpg"].astype(int)
    # the blurred logo would be a bright yellow blob; the background stays dark everywhere
    hsv = cv2.cvtColor(layers["background.jpg"], cv2.COLOR_BGR2HSV)
    assert (hsv[..., 2] < 140).all()
    edge = np.concatenate([bg[:20].reshape(-1, 3), bg[-20:].reshape(-1, 3)]).mean(axis=0)
    native = [int(splash.NATIVE_HEX[i : i + 2], 16) for i in (5, 3, 1)]  # BGR
    assert np.abs(edge - native).max() <= 6


def test_geometry_places_the_logo(art):
    info = splash.geometry(art)
    assert info["art"]["logoWidth"] == pytest.approx(0.54)
    assert 0 < info["art"]["logoCenterY"] < 1
    assert info["art"]["aspect"] == pytest.approx(1000 / splash.BOTTOM, abs=1e-5)
    assert info["nativeBackground"] == splash.NATIVE_HEX


def test_app_json_native_splash_uses_the_background_colour():
    expo = json.loads((splash.ROOT / "frontend" / "app.json").read_text())["expo"]
    plugin = next(p[1] for p in expo["plugins"] if isinstance(p, list) and p[0] == "expo-splash-screen")
    assert plugin["backgroundColor"] == splash.NATIVE_HEX


def test_check_reports_missing_and_stale_files(tmp_path, capsys):
    geometry = tmp_path / "geometry.json"
    assert splash.main(["--check"], out=tmp_path, geometry_path=geometry) == 1
    assert splash.main([], out=tmp_path, geometry_path=geometry) == 0
    assert splash.main(["--check"], out=tmp_path, geometry_path=geometry) == 0
    geometry.write_text("{}")
    assert splash.main(["--check"], out=tmp_path, geometry_path=geometry) == 1
    assert "geometry.json" in capsys.readouterr().out


def test_missing_source(tmp_path):
    with pytest.raises(FileNotFoundError):
        splash.main([], source=tmp_path / "none.png", out=tmp_path, geometry_path=tmp_path / "g.json")


def test_lossy_check_accepts_compression_but_not_changes(tmp_path, layers):
    art = layers["art.webp"]
    path = tmp_path / "art.webp"
    # another encoder setting stands for another machine's libwebp
    cv2.imwrite(str(path), art, [cv2.IMWRITE_WEBP_QUALITY, 80])
    assert splash.lossy_current(path, art)
    cv2.imwrite(str(path), np.roll(art, 2, axis=1), [cv2.IMWRITE_WEBP_QUALITY, splash.WEBP_QUALITY])
    assert not splash.lossy_current(path, art)
    cv2.imwrite(str(path), art[:-1], [cv2.IMWRITE_WEBP_QUALITY, splash.WEBP_QUALITY])
    assert not splash.lossy_current(path, art)
