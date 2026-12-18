import { EXPANSIONS, playedExpansions, type CatalogIndex, type Expansion, type HalfPosition, type Species } from '@/catalog';
import { SLOTS, type Game } from '@/scoring';
import type { SavedGame } from '@/store';
import { TYPE_LABELS } from '@/ui/glossary';

/** Identical copies of a card half (same species, same Pokéball), shown once in the picker. */
export interface PickerOption {
  key: string;
  /** A free physical card of the group: the one placed when this option is picked. */
  cardId: string;
  speciesKey: string;
  species: Species;
  ball: string | null;
  /** Free copies left (a card placed anywhere in the game is no longer free). */
  available: number;
  /** Expansions the free copies come from. */
  expansions: Expansion[];
}

/** Narrows the picker to some Pokémon types and expansions; an empty or missing set filters nothing. */
export interface PickerFilter {
  types?: ReadonlySet<string>;
  expansions?: ReadonlySet<Expansion>;
}

/** How many times each card id is placed in the game (hosts and slots). */
export function usedCards(game: Game): Map<string, number> {
  const used = new Map<string, number>();
  const add = (id: string) => used.set(id, (used.get(id) ?? 0) + 1);
  for (const player of game.players) {
    for (const host of player.hosts) {
      if (host.cardId) add(host.cardId);
      for (const slot of SLOTS) host.slots[slot].forEach(add);
    }
  }
  return used;
}

/** The Pokémon type each battle arena stands for, as the type chips name them. */
const ARENA_TYPES: Record<string, string> = { fogo: 'fogo', planta: 'planta', veneno: 'venenoso' };

/** Pokémon types of a card half: a Pokémon's own, or the one its battle arena stands for. Gyms have none. */
export function speciesTypes(species: Species): string[] {
  if (species.types) return species.types;
  if (species.arena) return [ARENA_TYPES[species.arena] ?? species.arena];
  return [];
}

function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/**
 * Card halves that fit a position, one option per group of identical copies, sorted by name.
 * Groups whose copies are all placed are left out, and so are cards of expansions the game does not play.
 * `freeCardId` (the card being replaced) counts as free. `filter` keeps only the types and expansions chosen.
 */
export function pickerOptions(
  index: CatalogIndex,
  position: HalfPosition,
  query: string,
  game: Game & Pick<SavedGame, 'expansions'>,
  freeCardId?: string,
  filter: PickerFilter = {},
): PickerOption[] {
  const used = usedCards(game);
  if (freeCardId) used.delete(freeCardId);
  const q = normalize(query);
  const expansions = new Set(playedExpansions(game.expansions));
  const groups = new Map<string, PickerOption>();
  for (const card of index.data.cards) {
    const half =
      card.kind === 'tree'
        ? position === 'tree'
          ? card.tree
          : undefined
        : position === 'tree'
          ? undefined
          : card.halves[position];
    if (!half || !expansions.has(card.expansion)) continue;
    if (filter.expansions?.size && !filter.expansions.has(card.expansion)) continue;
    const species = index.species(half.species);
    if (filter.types?.size && !speciesTypes(species).some((t) => filter.types!.has(t))) continue;
    const haystack = normalize([species.name, ...(species.types ?? []), card.id].join(' '));
    if (q && !haystack.includes(q)) continue;
    const key = `${half.species}@${half.ball ?? 'none'}`;
    const group = groups.get(key) ?? {
      key,
      cardId: '',
      speciesKey: half.species,
      species,
      ball: half.ball,
      available: 0,
      expansions: [],
    };
    groups.set(key, group);
    if (used.has(card.id)) continue;
    group.available += 1;
    group.cardId ||= card.id;
    if (!group.expansions.includes(card.expansion)) group.expansions.push(card.expansion);
  }
  return [...groups.values()]
    .filter((g) => g.available > 0)
    .sort((a, b) => a.species.name.localeCompare(b.species.name, 'pt-BR') || a.cardId.localeCompare(b.cardId));
}

/** Pokémon types among the options, sorted by their label: the picker's type chips. */
export function pickerTypes(options: PickerOption[]): string[] {
  const types = new Set(options.flatMap((o) => speciesTypes(o.species)));
  return [...types].sort((a, b) => (TYPE_LABELS[a] ?? a).localeCompare(TYPE_LABELS[b] ?? b, 'pt-BR'));
}

/**
 * Expansions among the options, in catalog order: the picker's league chips. Empty when every option
 * comes from one expansion, since a single chip would filter nothing.
 */
export function pickerExpansions(options: PickerOption[]): Expansion[] {
  const present = new Set(options.flatMap((o) => o.expansions));
  return present.size > 1 ? EXPANSIONS.filter((e) => present.has(e)) : [];
}

/** The name under a tile: "Pewter" for a gym, "Arena de Fogo" for a battle arena, a Pokémon's name as is. */
export function tileName(name: string): string {
  return name.replace(/^Ginásio de /, '').replace(/^Arena de batalha de /, 'Arena de ');
}

export const SLOT_LABELS: Record<HalfPosition, string> = {
  tree: 'Ginásio',
  top: 'Cima',
  bottom: 'Baixo',
  left: 'Esquerda',
  right: 'Direita',
};

/** Width a picker tile aims for, by the shape of what is shown: a whole gym, a wide top/bottom half, a narrow side. */
const PICKER_TILE: Record<HalfPosition, number> = { tree: 120, top: 170, bottom: 170, left: 90, right: 90 };
/** Columns on a phone, never fewer. */
const PICKER_MIN_COLUMNS: Record<HalfPosition, number> = { tree: 3, top: 2, bottom: 2, left: 4, right: 4 };

/** How many cards across the picker shows: the phone's count, more on a wide screen. */
export function pickerColumns(position: HalfPosition, width: number): number {
  return Math.max(PICKER_MIN_COLUMNS[position], Math.floor(width / PICKER_TILE[position]));
}
