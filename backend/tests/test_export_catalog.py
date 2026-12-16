"""Tests for the catalog export to the app."""

import copy
import json

import pytest

from pipeline import export_catalog, validate_catalog


def test_committed_app_catalog_is_up_to_date():
    assert export_catalog.main(["--check"]) == 0


def test_export_writes_json_matching_yaml(tmp_path, capsys):
    out = tmp_path / "catalog.json"
    assert export_catalog.main([], output=out) == 0
    assert json.loads(out.read_text(encoding="utf-8")) == validate_catalog.load()
    assert export_catalog.main(["--check"], output=out) == 0
    assert "up to date" in capsys.readouterr().out


def test_check_fails_when_out_of_date(tmp_path, capsys):
    out = tmp_path / "catalog.json"
    assert export_catalog.main(["--check"], output=out) == 1
    out.write_text("{}", encoding="utf-8")
    assert export_catalog.main(["--check"], output=out) == 1
    assert "out of date" in capsys.readouterr().out


def test_invalid_catalog_is_not_exported():
    broken = copy.deepcopy(validate_catalog.load())
    broken["cards"].pop()
    with pytest.raises(ValueError, match="catalog is invalid"):
        export_catalog.render(broken)
