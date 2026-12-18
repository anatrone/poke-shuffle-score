import cv2
import numpy as np
import pytest

from pipeline import export_home_background as home


@pytest.fixture(scope="module")
def rendered():
    return home.render(home.load())


def test_committed_background_is_up_to_date():
    assert home.main(["--check"]) == 0


def test_letterbox_bars_are_cut_off(rendered):
    source = home.load()
    assert rendered.shape[1] == source.shape[1]
    assert rendered.shape[0] < source.shape[0]
    rows = rendered.mean(axis=(1, 2))
    # the painting's own darkest rows are still far from the black bars
    assert rows[0] > 2 * home.BAR_LEVEL / 3 and rows[-1] > 2 * home.BAR_LEVEL / 3


def test_top_and_bottom_are_darker_than_the_middle():
    factor = home.shade(1000)
    middle = factor[500]
    assert factor[0] < 0.6 * middle
    assert factor[-1] < 0.5 * middle
    assert np.all(factor <= home.OVERALL + 1e-9)


def test_without_bars_on_a_synthetic_frame():
    frame = np.zeros((100, 50, 3), np.uint8)
    frame[10:90] = 120
    assert home.without_bars(frame).shape == (80, 50, 3)


def test_check_reports_missing_and_stale(tmp_path, capsys):
    out = tmp_path / "bg.jpg"
    assert home.main(["--check"], out=out) == 1
    assert home.main([], out=out) == 0
    assert home.main(["--check"], out=out) == 0
    image = cv2.imread(str(out))
    image[:50] = 0
    cv2.imwrite(str(out), image)
    assert home.main(["--check"], out=out) == 1
    assert "stale" in capsys.readouterr().out
