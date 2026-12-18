import cv2
import numpy as np
import pytest

from pipeline import export_support_icons as sup


@pytest.fixture(scope="module")
def icons():
    return sup.render(sup.load())


def test_committed_icons_are_up_to_date():
    assert sup.main(["--check"]) == 0


def test_every_icon_is_there(icons):
    types = [name for _, names in sup.TYPE_ROWS for name in names]
    assert len(types) == 14
    assert {f"type-{t}" for t in [*types, "dragao"]} | {f"equivalent-{e}" for e in sup.EQUIVALENTS} | {
        f"symbol-{s}" for s in sup.SYMBOLS
    } == set(icons)


def test_type_badges_are_round_and_solid(icons):
    for name, image in icons.items():
        if not name.startswith("type-"):
            continue
        assert image.shape == (sup.TYPE_SIZE, sup.TYPE_SIZE, 4)
        alpha = image[..., 3]
        c = sup.TYPE_SIZE // 2
        assert alpha[c, c] == 255, name
        assert alpha[0, 0] == alpha[0, -1] == alpha[-1, 0] == alpha[-1, -1] == 0, name
        # a disc fills about pi/4 of its square
        assert 0.7 < (alpha > 128).mean() < 0.85, name


def test_type_badges_have_their_colour(icons):
    def hue(image):
        hsv = cv2.cvtColor(image[..., :3], cv2.COLOR_BGR2HSV)
        keep = (image[..., 3] == 255) & (hsv[..., 1] > 120)
        return float(np.median(hsv[..., 0][keep]))

    assert 95 < hue(icons["type-agua"]) < 115  # blue
    assert 20 < hue(icons["type-eletrico"]) < 35  # yellow
    assert 40 < hue(icons["type-planta"]) < 80  # green
    assert hue(icons["type-fogo"]) < 20  # orange
    assert 95 < hue(icons["type-dragao"]) < 125  # blue, from the Mew card


def test_symbols_keep_their_shape(icons):
    for name in sup.SYMBOLS:
        image = icons[f"symbol-{name}"]
        assert image.shape[0] == sup.SYMBOL_HEIGHT
        assert (image[..., 3] > 128).mean() > 0.2, name
    # the name banner is a long bar
    bar = icons["symbol-nome-pokemon"]
    assert bar.shape[1] / bar.shape[0] > 4


def test_check_reports_stale_and_missing(tmp_path, capsys):
    assert sup.main(["--check"], out=tmp_path) == 1
    assert sup.main([], out=tmp_path) == 0
    assert sup.main(["--check"], out=tmp_path) == 0
    path = tmp_path / "type-fogo.png"
    image = cv2.imread(str(path), cv2.IMREAD_UNCHANGED)
    image[40:60, 40:60, :3] ^= 255
    cv2.imwrite(str(path), image)
    assert sup.main(["--check"], out=tmp_path) == 1
    assert "type-fogo.png" in capsys.readouterr().out
