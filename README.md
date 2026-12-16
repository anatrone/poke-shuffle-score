# Poke Shuffle Score

An offline Android score counter for **Pokémon Shuffle**, a fan-made Pokémon reskin of the board game *Forest Shuffle*.

Scoring Forest Shuffle by hand is slow and error-prone: every card scores differently, some depend on the rest of your forest and some on the other players. This app does the counting for you. Point the phone camera at each tree (Gym) and the app recognizes the tree card and the cards attached to its four sides. It then adds up each player's score. You can review every tree, fix any card by hand, or build a tree from scratch without the camera.

## Features (planned)

- Live recognition from the camera preview. You don't need to take photos.
- Works fully offline: recognition and scoring run on the device.
- Scores per player, including rules that compare players and the Pokécentro (cave).
- Manual review and editing: add, change or remove cards, or add whole trees.
- Base game, the three expansions (Johto, Hoenn, Sinnoh) and promo cards.

## Repository layout

| Folder | Purpose |
|---|---|
| `frontend/` | React Native app (Expo, TypeScript). Runs recognition and scoring on the phone. |
| `backend/` | Python development pipeline: validates the card catalog, processes card images (OpenCV), and trains and exports the on-device recognition model (TFLite). It is not a server. |
| `docs/` | Game manual, disclaimer, reference card and the extracted scoring rules. |
| `shared/fixtures/` | Example games with expected scores, used by the tests. |

## Card images

Card scans live in `backend/assets/cards/<kind>/<expansion>/`:

- **kind** is `trees` (Gym cards), `vertical` (split top/bottom), `horizontal` (split left/right) or `other` (Pokécentro / Team Rocket).
- **expansion** is `base` (Kanto), `expansion_one` (Johto, i.e. *Alpine*), `expansion_two` (Hoenn, i.e. *Woodland Edge*), `expansion_three` (Sinnoh, i.e. *Exploration*) or `promotional_cards`.

Files are named after the code printed on the card: `pokemon_shuffle_card_<code>.png`. For example `pokemon_shuffle_card_118.png`, `pokemon_shuffle_card_a01.png`, `pokemon_shuffle_card_p012.png` or `pokemon_shuffle_card_pc01.png`. A `_v1` suffix marks an older card version whose printed code is also used by a newer card.

## Disclaimer

Pokémon Shuffle is a non-commercial fan project created by Daniel Sas (@sas_) for personal, recreational use. All Pokémon characters, names and elements belong to The Pokémon Company, Nintendo, Game Freak and Creatures Inc. *Forest Shuffle* is a game by Lookout Games. This project is not affiliated with, endorsed by or licensed by any of these companies. See `docs/manual/disclaimer.png` for the original statement.
