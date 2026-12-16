# Scoring rules

How Poke Shuffle Score counts points. The source is the game manual
([`docs/manual/pokemon-shuffle-manual.pdf`](manual/pokemon-shuffle-manual.pdf)) and the printed card texts.
Every card is transcribed in [`backend/catalog/cards.yaml`](../backend/catalog/cards.yaml), and
`uv run python -m pipeline.validate_catalog` (in `backend/`) checks it against the card images and the
vocabulary below.
`uv run python -m pipeline.export_catalog` copies it to the app (`frontend/src/catalog/catalog.json`),
where the scoring engine (`frontend/src/scoring/`) implements these rules. A test fails when the JSON is
out of date.

Card terms stay in Portuguese, as printed on the cards.

## 1. The field

Each trainer (*Treinador*) builds a field (*campo*) made of:

| Piece | What it is | Holds Pokémon? |
|---|---|---|
| **Ginásio** (gym) | A tree card. There are 8 base gym types plus expansion and promo gyms. | Yes, 4 edges |
| **Pokédex** | Any card played face down instead of a gym. It is **not** a gym and has no gym type. | Yes, 4 edges |
| **Arena de batalha** (Hoenn) | A tree-like card. It is **neither a gym nor a Pokémon**. | Yes, 4 edges |
| **Pokémon** | One visible half of a split card (top/bottom or left/right), attached to the matching edge of a host. | — |
| **Pokécentro** | The cave. Cards are tucked under it during play. | — |
| **Equipe Rocket** | Winter cards. They end the game and are never in a field. | — |

A Pokémon always sits on a **host** (gym, Pokédex or arena), in the slot that matches its half:
`top`, `bottom`, `left` or `right`. The hidden half of a split card doesn't count for anything.

- An edge with no card is *vago* (empty).
- A host is **fully occupied** (*totalmente ocupado*) when each of its 4 edges holds at least one card.
- A slot normally holds a single Pokémon. Section 5 lists the exceptions (stacking).

## 2. Final score

From the manual, *Pontuação*:

> Calculate the points of all visible cards in your field, and add the number of cards under your
> Pokécentro, if any.

```
score(player) = Σ score(card) for every visible gym, arena and Pokémon in the field
              + score(Pokécentro)
```

- A Pokédex scores nothing by itself.
- Cards whose `scoring` is `null` score 0. Examples: the psychic Pokémon, Ditto, Snorlax and the Arenas,
  which only grant effects.
- The highest score wins. Ties share the victory.

Some rules compare against other trainers (`majority`), so the app always scores the whole game at once.

## 3. Pokécentro

| Card | Score |
|---|---|
| pc01–pc05 (base) | 1 per card under it |
| pc06 Oreburgh | 2 per card under it |
| pc07 Veilstone | 1 per card under it, + 3 per `fogo` Pokémon in the field |
| pc08 Snowpoint | 1 per card under it, **or** 5 if it has no cards |
| pc09 Sunyshore | 1 per card under it (its bonus only changes play) |
| pc10 Canalave | 1 per card under it (its bonus only changes play) |

The Sinnoh Pokécentros are used instead of the base ones (asymmetric variant). In the catalog they are
`other_cards` with `scoring: {per_card, plus?, if_empty?}`.

## 4. Selectors

Selectors are written `of: [...]` in a rule. Each one counts **visible cards in the scoring player's field**.

| Selector | Counts |
|---|---|
| `gyms` | Gym cards. Pokédex and Arenas are not gyms. Caterpie adds one extra copy of its host's gym type (section 5). |
| `gym:<id>` | Gyms of that type, e.g. `gym:pewter` |
| `arena` | Arena cards |
| `pokedex` | Pokédex cards, plus gyms turned into a Pokédex by Celebi |
| `pokemon` | Pokémon cards |
| `type:<t>` | Pokémon with that type. A dual-type Pokémon matches both of its types. |
| `name:<Name>` | Pokémon with that name, including cards that `counts_as` that name |
| `ball:<b>` | Gyms and Pokémon printed with that Pokéball |
| `ball:same_as_self` | Cards with the same Pokéball as the scoring card |
| `expansion:<league>` | Cards with that league icon (`johto` = J, `hoenn` = H) |
| `slot:bottom` | Pokémon in a bottom slot |
| `full_gym` | Fully occupied gyms |
| `cave_card` | Cards under the player's Pokécentro |

When `of` lists several selectors, the counts are **added together**.
For example, Electabuzz "1 x Ginásio, planta" scores `#gyms + #planta`.

Types: `terrestre, agua, venenoso, normal, fogo, planta, voador, inseto, eletrico, psiquico, sombrio,
fantasma, metal, fada`, plus `dragao` (Mew/Mewtwo, section 8).

Pokéballs: `poke, level, dive, heavy, sports, safari, friend, park, love, master`. The promo balls
`gold` (Violet), `moon` (Scovillain) and `hisuian` (Stufful) only match themselves. Two cards print no
Pokéball (`ball: null`): Ginásio Secreto and Mew/Mewtwo.

## 5. Rule types

`N` is the count produced by the `of` selectors, including the scoring card itself when it matches. Unless stated otherwise, a rule scores **per card**:
each copy scores independently.

| `type` | Score | Example |
|---|---|---|
| `fixed` | `points` | Hoothoot: 5 |
| `per` | `points × N` | Spearow: 3 x voador |
| `per_distinct` | `points ×` number of different species among the matches | Jumpluff: 2 per different voador |
| `per_card_on_host` | `points ×` Pokémon on this card's own host (gyms: on itself) | Viridian: 2 per Pokémon on this gym |
| `count_at_least` | `points` if `N ≥ n`, else 0 | Rhyhorn: 10 if ≥1 Voltorb |
| `count_at_most` | `points` if `N ≤ n`, else 0 | Zubat: 1 if ≤6 gyms |
| `distinct_at_least` | `points` if the number of distinct matches is `≥ n`, otherwise `base` | Pewter: 10 if ≥8 different gyms; Mankey: 5, or 15 if ≥3 different planta |
| `majority` | `points` if **no other trainer** has a higher `N` (ties count as majority), otherwise `base` | Vermilion: 1, or 3 |
| `on_host` | `points` if this Pokémon's host matches | Geodude: 5 on Pewter; Swablu: 5 on an Arena |
| `host_has` | `points` if another Pokémon on the same host matches | Rattata: 15 if a fogo is on this gym |
| `host_lacks` | `points` if no Pokémon on the same host matches | Charizard: 7 if no fogo/eletrico here |
| `alone_on_host` | `points` if it is the only Pokémon on its host | Mudkip: 10 |
| `pair_in_slot` | `points` per slot holding two of them (scored once per pair) | Staryu: 5 |
| `set_table` | **Scored once per player** for the whole set: `table[N-1]`, last value when `N` exceeds the table | Saffron: 1, 4, 9 … 49; Lapras: 5/15/25 |
| `distinct_set_table` | **Scored once per player** for all cards sharing this rule type and `of`: `table[D-1]`, where `D` = distinct species matching `of`. The longest table among them is used. | Butterfree & co: 0, 3, 6, 12, 20, 35, 55; Volcarona extends it to 80 |
| `count_table` | `table[N-1]` (per card, capped at the last value) | Charmander promo: Diglett 1..5 → 0, 3, 6, 12, 20 |
| `distinct_table` | `table[D-1]` (per card, capped) | Treecko: different planta 1, 3, 6, 10, 15 |
| `range_table` | Points of the range `{min, max}` that contains `N` | Scovillain: 0–5 gyms → 15, 6–10 → 7, 11+ → 3 |
| `manual` | Entered by hand in the app | Mewtwo: copies another trainer's card |

`null` means the card scores 0.

## 6. Card flags

| Flag | Meaning | Cards |
|---|---|---|
| `counts_as: <Name>` | Also matches `name:<Name>` and joins that name's sets | Diglett/Dugtrio Alola → Diglett, Gigantamax Lapras → Lapras, Illumise → Volbeat, Scizor → Scyther |
| `allows_stack: <selector>` | On the host holding this card, any number of matching cards may share a slot | Diglett (Diglett), Dugtrio Alola (Diglett), Roselia (venenoso) |
| `stack: 2` | Up to 2 of this species may share a slot | Staryu |
| `stacks_on: <selector>` | Placed on top of a matching Pokémon on a gym/arena. Both cards stay visible. | Togepi (voador) |
| `host_gym_counts_double` | Scores nothing, but its gym counts as one more gym of that type | Caterpie |
| `gym_counts_as_pokedex` | Its host gym counts as a Pokédex instead of a gym | Celebi (p012) |
| `host_gym_scores_zero` | Its host gym scores 0 | Celebi (p012_v1) |
| `extra_prints` | Extra physical copies beyond the printed count | Sunflora (p012 and p012_v1 are both valid) |
| `family_count` | Total printed in brackets, e.g. Pichu "4 (7)" | Pichu |

## 7. Catalog format

```yaml
species:            # one entry per distinct card face (same name + same rule)
  <key>: {name, kind: pokemon|gym|arena, expansion, cost, printed_count, types?, gym?, arena?, text?, scoring, ...flags}
cards:              # one entry per image file
  - {id, kind: tree|vertical|horizontal, expansion, image, tree: {species, ball}}
  - {id, kind: vertical,   ..., halves: {top: {species, ball}, bottom: {...}}}
  - {id, kind: horizontal, ..., halves: {left: {...}, right: {...}}}
other_cards:        # Equipe Rocket and Pokécentros
  - {id, kind: rocket|pokecentro, expansion, image, name?, scoring?}
```

Leagues: `kanto` (base), `johto` (J), `hoenn` (H), `sinnoh` (S, new & rare), `promo` (★).

The validator checks that:

- every image has exactly one entry, and every entry has an image;
- halves match the card kind;
- every species, type, ball, gym and selector is known;
- every rule has exactly its fields;
- each species appears on as many halves as its printed count (+ `extra_prints`).

## 8. Confirmed decisions

Points the cards leave open, confirmed by the project owner:

1. **Single gyms are separate gym types.** Lavaridge, Violet, Mauville, Polícia Jenny, Eterna and Ginásio
   Secreto each count as their own type when counting different gyms (Pewter, Bellsprout, `gyms` distinct).
2. **Zubat (p017)** scores 1 if the field has at most 6 gyms. The trophy partly hides the number.
3. **Mew / Mewtwo (es01)** are `dragao` type. That type is not on the support card.
4. **Mewtwo** ("choose a card of another trainer and score it based on your field") is scored manually in
   the app (`manual` rule).
5. **A card counts itself** in its own `per` count when it matches. Spearow (3 x voador) scores 3 on its
   own, and Mareep/Voltorb (3 x cards with the same Pokéball) count their own Pokéball.
