import cv2
import numpy as np
import pytest

from pipeline import export_expansion_icons as icons


@pytest.fixture(scope="module")
def rendered():
    return icons.render(icons.load())


def test_committed_icons_are_up_to_date():
    assert icons.main(["--check"]) == 0


def test_one_square_transparent_icon_per_expansion(rendered):
    assert set(rendered) == {"kanto", "johto", "hoenn", "sinnoh", "promo"}
    for image in rendered.values():
        assert image.shape == (icons.SIZE, icons.SIZE, 4)
        alpha = image[..., 3]
        # corners are transparent, the centre is the symbol
        assert alpha[0, 0] == alpha[0, -1] == alpha[-1, 0] == alpha[-1, -1] == 0
        assert alpha[icons.SIZE // 2, icons.SIZE // 2] == 255


def test_symbols_are_solid_and_fill_most_of_the_square(rendered):
    for name, image in rendered.items():
        covered = (image[..., 3] > 128).mean()
        assert 0.4 < covered < 0.9, name


def test_symbols_have_their_colour(rendered):
    # mean hue of the opaque, saturated pixels (OpenCV hue: 0–180)
    def hue(image):
        hsv = cv2.cvtColor(image[..., :3], cv2.COLOR_BGR2HSV)
        keep = (image[..., 3] == 255) & (hsv[..., 1] > 100)
        return float(np.median(hsv[..., 0][keep]))

    assert 45 < hue(rendered["kanto"]) < 85  # green
    assert 120 < hue(rendered["johto"]) < 150  # purple
    assert 95 < hue(rendered["hoenn"]) < 115  # blue
    assert hue(rendered["sinnoh"]) < 10 or hue(rendered["sinnoh"]) > 170  # red


def test_matte_fills_holes():
    crop = np.full((20, 20, 3), (90, 50, 40), np.uint8)
    cv2.rectangle(crop, (4, 4), (15, 15), (255, 255, 255), 2)  # a ring
    alpha = icons.matte(crop)
    assert alpha[10, 10] == 255  # its inside is part of the symbol
    assert alpha[1, 1] == 0


def test_check_reports_stale_and_missing(tmp_path, capsys):
    assert icons.main(["--check"], out=tmp_path) == 1
    assert icons.main([], out=tmp_path) == 0
    assert icons.main(["--check"], out=tmp_path) == 0
    image = cv2.imread(str(tmp_path / "kanto.png"), cv2.IMREAD_UNCHANGED)
    image[40:50, 40:50, :3] ^= 255
    cv2.imwrite(str(tmp_path / "kanto.png"), image)
    assert icons.main(["--check"], out=tmp_path) == 1
    assert "kanto.png" in capsys.readouterr().out


def test_missing_source(tmp_path):
    with pytest.raises(FileNotFoundError):
        icons.main([], source=tmp_path / "none.png", out=tmp_path)
