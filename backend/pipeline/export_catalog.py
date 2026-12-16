"""Export backend/catalog/cards.yaml to the JSON file bundled in the app.

Usage: uv run python -m pipeline.export_catalog [--check]
With --check nothing is written; the exit code is 1 when the committed JSON is out of date.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

from pipeline import validate_catalog

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "frontend" / "src" / "catalog" / "catalog.json"


def render(catalog: dict[str, Any]) -> str:
    errors = validate_catalog.validate(catalog)
    if errors:
        raise ValueError("catalog is invalid:\n" + "\n".join(errors))
    return json.dumps(catalog, ensure_ascii=False, indent=1) + "\n"


def main(argv: list[str] | None = None, output: Path = OUTPUT) -> int:
    args = sys.argv[1:] if argv is None else argv
    content = render(validate_catalog.load())
    if "--check" in args:
        if not output.exists() or output.read_text(encoding="utf-8") != content:
            print(f"{output} is out of date: run `uv run python -m pipeline.export_catalog`")
            return 1
        print(f"{output} is up to date")
        return 0
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(content, encoding="utf-8")
    print(f"wrote {output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
