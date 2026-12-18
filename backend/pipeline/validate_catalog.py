"""Validate backend/catalog/cards.yaml against the card images and the rule vocabulary (docs/rules.md).

Usage: uv run python -m pipeline.validate_catalog [catalog.yaml]
Exit code 0 when the catalog is valid; otherwise every problem is printed and the exit code is 1.
"""

from __future__ import annotations

import sys
from collections import Counter
from pathlib import Path
from typing import Any

import yaml

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "catalog" / "cards.yaml"
CARDS_DIR = ROOT / "assets" / "cards"

EXPANSIONS = {"kanto", "johto", "hoenn", "sinnoh", "promo"}
SPECIES_KINDS = {"pokemon", "gym", "arena"}
CARD_KINDS = {"tree": ("tree",), "vertical": ("top", "bottom"), "horizontal": ("left", "right")}
OTHER_KINDS = {"rocket", "pokecentro"}
TYPES = {
    "terrestre",
    "agua",
    "venenoso",
    "normal",
    "fogo",
    "planta",
    "voador",
    "inseto",
    "eletrico",
    "psiquico",
    "sombrio",
    "fantasma",
    "metal",
    "fada",
    "dragao",
}
BALLS = {
    "poke",
    "level",
    "dive",
    "heavy",
    "sports",
    "safari",
    "friend",
    "park",
    "love",
    "master",
    "gold",
    "moon",
    "hisuian",
}
GYMS = {
    "vermilion",
    "pewter",
    "viridian",
    "cinnabar",
    "fuchsia",
    "celadon",
    "cerulean",
    "saffron",
    "goldenrod",
    "azalea",
    "lavaridge",
    "violet",
    "mauville",
    "police_jenny",
    "eterna",
    "secret",
}
ARENAS = {"planta", "fogo", "veneno"}
# selectors without a value; the rest are "<prefix>:<value>"
PLAIN_SELECTORS = {"gyms", "arena", "pokedex", "pokemon", "cave_card", "full_gym"}
RULE_FIELDS: dict[str, set[str]] = {
    "fixed": {"points"},
    "per": {"of", "points"},
    "per_distinct": {"of", "points"},
    "per_card_on_host": {"points"},
    "count_at_least": {"of", "n", "points"},
    "count_at_most": {"of", "n", "points"},
    "distinct_at_least": {"of", "n", "base", "points"},
    "majority": {"of", "base", "points"},
    "on_host": {"of", "points"},
    "host_has": {"of", "points"},
    "host_lacks": {"of", "points"},
    "alone_on_host": {"points"},
    "pair_in_slot": {"points"},
    "set_table": {"of", "table"},
    "count_table": {"of", "table"},
    "distinct_set_table": {"of", "table"},
    "distinct_table": {"of", "table"},
    "range_table": {"of", "ranges"},
    "manual": set(),
}


def load(path: Path = CATALOG) -> dict[str, Any]:
    with path.open(encoding="utf-8") as f:
        return yaml.safe_load(f)


def check_selector(sel: Any, names: set[str]) -> str | None:
    if not isinstance(sel, str):
        return f"selector must be a string: {sel!r}"
    if sel in PLAIN_SELECTORS:
        return None
    prefix, _, value = sel.partition(":")
    valid = {
        "type": TYPES,
        "ball": BALLS | {"same_as_self"},
        "gym": GYMS,
        "expansion": EXPANSIONS,
        "slot": {"top", "bottom", "left", "right"},
        "name": names,
    }.get(prefix)
    if valid is None:
        return f"unknown selector {sel!r}"
    if value not in valid:
        return f"unknown value in selector {sel!r}"
    return None


def check_rule(rule: Any, names: set[str]) -> list[str]:
    if rule is None:
        return []
    if not isinstance(rule, dict) or rule.get("type") not in RULE_FIELDS:
        return [f"unknown rule {rule!r}"]
    expected = RULE_FIELDS[rule["type"]]
    errors = []
    if set(rule) - {"type"} != expected:
        errors.append(f"rule {rule['type']} needs fields {sorted(expected)}, got {sorted(set(rule) - {'type'})}")
    for sel in rule.get("of", []):
        if err := check_selector(sel, names):
            errors.append(err)
    for key in ("points", "n", "base"):
        if key in rule and not isinstance(rule[key], int):
            errors.append(f"rule field {key} must be an integer")
    if "table" in rule and not (isinstance(rule["table"], list) and all(isinstance(v, int) for v in rule["table"])):
        errors.append("rule table must be a list of integers")
    for r in rule.get("ranges", []):
        if set(r) != {"min", "max", "points"}:
            errors.append(f"bad range {r!r}")
    return errors


def species_names(catalog: dict[str, Any]) -> set[str]:
    return {s["name"] for s in catalog["species"].values()}


def validate_species(catalog: dict[str, Any]) -> list[str]:
    errors = []
    names = species_names(catalog)
    for key, s in catalog["species"].items():
        where = f"species {key}"
        for field in ("name", "kind", "expansion", "cost", "printed_count", "scoring"):
            if field not in s:
                errors.append(f"{where}: missing {field}")
        if s.get("kind") not in SPECIES_KINDS:
            errors.append(f"{where}: bad kind {s.get('kind')!r}")
        if s.get("expansion") not in EXPANSIONS:
            errors.append(f"{where}: bad expansion {s.get('expansion')!r}")
        if s.get("kind") == "pokemon" and not s.get("types"):
            errors.append(f"{where}: pokemon without types")
        if unknown := set(s.get("types", [])) - TYPES:
            errors.append(f"{where}: unknown types {sorted(unknown)}")
        if s.get("kind") == "gym" and s.get("gym") not in GYMS:
            errors.append(f"{where}: unknown gym {s.get('gym')!r}")
        if s.get("kind") == "arena" and s.get("arena") not in ARENAS:
            errors.append(f"{where}: unknown arena {s.get('arena')!r}")
        if "counts_as" in s and s["counts_as"] not in names:
            errors.append(f"{where}: counts_as unknown species {s['counts_as']!r}")
        for field in ("allows_stack", "stacks_on"):
            if field in s and (err := check_selector(s[field], names)):
                errors.append(f"{where}: {err}")
        errors += [f"{where}: {e}" for e in check_rule(s.get("scoring"), names)]
    return errors


def validate_cards(catalog: dict[str, Any], cards_dir: Path = CARDS_DIR) -> list[str]:
    errors = []
    species = catalog["species"]
    seen_ids: Counter[str] = Counter()
    images = set()
    for card in catalog["cards"]:
        cid = card.get("id")
        seen_ids[cid] += 1
        images.add(card.get("image"))
        kind = card.get("kind")
        if kind not in CARD_KINDS:
            errors.append(f"card {cid}: bad kind {kind!r}")
            continue
        halves = {"tree": card["tree"]} if kind == "tree" else card.get("halves", {})
        if set(halves) != set(CARD_KINDS[kind]):
            errors.append(f"card {cid}: {kind} card needs halves {CARD_KINDS[kind]}, got {sorted(halves)}")
        for pos, half in halves.items():
            sp = species.get(half.get("species"))
            if sp is None:
                errors.append(f"card {cid} {pos}: unknown species {half.get('species')!r}")
            elif (kind == "tree") != (sp["kind"] in {"gym", "arena"}):
                errors.append(f"card {cid} {pos}: species {half['species']} ({sp['kind']}) does not fit a {kind} card")
            if half.get("ball") is not None and half["ball"] not in BALLS:
                errors.append(f"card {cid} {pos}: unknown ball {half['ball']!r}")
    for card in catalog["other_cards"]:
        seen_ids[card.get("id")] += 1
        images.add(card.get("image"))
        if card.get("kind") not in OTHER_KINDS:
            errors.append(f"card {card.get('id')}: bad kind {card.get('kind')!r}")
        if card.get("kind") == "pokecentro" and "per_card" not in card.get("scoring", {}):
            errors.append(f"card {card.get('id')}: pokecentro without per_card scoring")
    errors += [f"card id {cid} appears {n} times" for cid, n in seen_ids.items() if n > 1]

    on_disk = {p.relative_to(cards_dir).as_posix() for p in cards_dir.rglob("*.png")}
    errors += [f"image without catalog entry: {p}" for p in sorted(on_disk - images)]
    errors += [f"catalog entry without image: {p}" for p in sorted(images - on_disk)]
    return errors


def occurrences(catalog: dict[str, Any]) -> Counter[str]:
    count: Counter[str] = Counter()
    for card in catalog["cards"]:
        halves = [card["tree"]] if card["kind"] == "tree" else card["halves"].values()
        for half in halves:
            count[half["species"]] += 1
    return count


def validate_counts(catalog: dict[str, Any]) -> list[str]:
    """Each species must appear exactly as many times as the count printed on its card."""
    count = occurrences(catalog)
    errors = []
    for key, s in catalog["species"].items():
        expected = s["printed_count"] + s.get("extra_prints", 0)
        if count[key] != expected:
            errors.append(f"species {key}: printed count {expected}, found on {count[key]} card halves")
    return errors


def validate(catalog: dict[str, Any], cards_dir: Path = CARDS_DIR) -> list[str]:
    return validate_species(catalog) + validate_cards(catalog, cards_dir) + validate_counts(catalog)


def main(argv: list[str] | None = None) -> int:
    args = sys.argv[1:] if argv is None else argv
    catalog = load(Path(args[0]) if args else CATALOG)
    errors = validate(catalog)
    for e in errors:
        print(e)
    print(
        f"{len(catalog['species'])} species, {len(catalog['cards']) + len(catalog['other_cards'])} cards: "
        + ("OK" if not errors else f"{len(errors)} problem(s)")
    )
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
