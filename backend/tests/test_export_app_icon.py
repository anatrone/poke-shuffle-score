"""Tests for the app icon export."""

import json

import cv2
import numpy as np
import pytest

from pipeline import export_app_icon as eai


@pytest.fixture(scope="module")
def images():
    return eai.render(eai.load())


def test_committed_icons_are_up_to_date():
    assert eai.main(["--check"]) == 0


def test_sizes_and_channels(images):
    assert images["icon"].shape == (1024, 1024, 3)
    assert images["android-icon-foreground"].shape == (512, 512, 4)
    assert images["android-icon-background"].shape == (512, 512, 3)
    assert images["android-icon-monochrome"].shape == (432, 432, 4)
    assert images["splash-icon"].shape == (1024, 1024, 4)
    assert images["favicon"].shape == (48, 48, 3)
    logo = images["logo"]
    assert logo.shape[1] == eai.LOGO_WIDTH and logo.shape[2] == 4
    assert 1.4 < logo.shape[1] / logo.shape[0] < 2.6  # "Pokémon" over the SHUFFLE tiles


def test_bare_logo_is_cropped_to_the_logo(images):
    alpha = images["logo"][..., 3]
    # no empty border left around it, and the navy is gone
    assert alpha[0].max() > 0 or alpha[:, 0].max() > 0
    assert alpha[0, 0] == 0 and alpha[-1, -1] == 0


@pytest.mark.parametrize(
    ("name", "visible"),
    [
        ("android-icon-foreground", 66 / 108),  # the 66dp safe circle of the 108dp layer
        ("android-icon-monochrome", 66 / 108),
        ("splash-icon", 2 / 3),  # Android 12+ masks the splash image to its central circle
    ],
)
def test_logo_stays_inside_the_visible_circle(images, name, visible):
    alpha = images[name][..., 3]
    size = alpha.shape[0]
    ys, xs = np.nonzero(alpha > 16)
    radius = np.hypot(xs - size / 2, ys - size / 2).max()
    assert radius <= size * visible / 2


def test_matte_drops_the_background_and_the_publisher_mark():
    image = eai.load()
    alpha, (x0, y0, x1, y1) = eai.logo_matte(image)
    assert alpha[:300].max() == 0  # the patterned area above the logo
    # The logo is about twice as wide as tall; with the publisher mark below it would be ~1.2.
    assert 1.8 < (x1 - x0) / (y1 - y0) < 2.4


def test_monochrome_is_white_and_shows_the_bright_parts_only(images):
    mono = images["android-icon-monochrome"]
    visible = mono[..., 3] > 0
    assert visible.any()
    assert (mono[..., :3][visible] == 255).all()
    # Far less than the whole logo: the outlines and letters inside the tiles are cut out.
    foreground = cv2.resize(images["android-icon-foreground"], (432, 432))[..., 3] > 0
    assert visible.sum() < 0.8 * foreground.sum()


def test_app_json_icon_background_matches_the_cover(images):
    expo = json.loads((eai.ROOT / "frontend" / "app.json").read_text())["expo"]
    assert expo["android"]["adaptiveIcon"]["backgroundColor"] == eai.BACKGROUND_HEX
    b, g, r = eai.background_colour(eai.load())
    assert f"#{int(r):02X}{int(g):02X}{int(b):02X}" == eai.BACKGROUND_HEX


def test_check_reports_missing_and_stale_files(tmp_path, capsys):
    assert eai.main(["--check"], out=tmp_path) == 1
    assert eai.main([], out=tmp_path) == 0
    assert eai.main(["--check"], out=tmp_path) == 0
    cv2.imwrite(str(tmp_path / "favicon.png"), np.zeros((48, 48, 3), np.uint8))
    assert eai.main(["--check"], out=tmp_path) == 1
    assert "favicon.png" in capsys.readouterr().out


def test_check_tolerates_rounding_across_cpus(tmp_path):
    assert eai.main([], out=tmp_path) == 0
    path = tmp_path / "favicon.png"
    image = cv2.imread(str(path), cv2.IMREAD_UNCHANGED).astype(int)
    cv2.imwrite(str(path), np.clip(image + 1, 0, 255).astype(np.uint8))
    assert eai.main(["--check"], out=tmp_path) == 0
    cv2.imwrite(str(path), np.clip(image + 5, 0, 255).astype(np.uint8))
    assert eai.main(["--check"], out=tmp_path) == 1


def test_missing_source(tmp_path):
    with pytest.raises(FileNotFoundError):
        eai.load(tmp_path / "nope.png")
