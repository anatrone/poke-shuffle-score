import { playedExpansions, type CatalogIndex, type HalfPosition, type Species } from '@/catalog';
import { SLOTS, type Game } from '@/scoring';
import type { SavedGame } from '@/store';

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

function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/**
 * Card halves that fit a position, one option per group of identical copies, sorted by name.
 * Groups whose copies are all placed are left out, and so are cards of expansions the game does not play.
 * `freeCardId` (the card being replaced) counts as free.
 */
export function pickerOptions(
  index: CatalogIndex,
  position: HalfPosition,
  query: string,
  game: Game & Pick<SavedGame, 'expansions'>,
  freeCardId?: string,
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
    const species = index.species(half.species);
    const haystack = normalize([species.name, ...(species.types ?? []), card.id].join(' '));
    if (q && !haystack.includes(q)) continue;
    const key = `${half.species}@${half.ball ?? 'none'}`;
    const group = groups.get(key) ?? { key, cardId: '', speciesKey: half.species, species, ball: half.ball, available: 0 };
    groups.set(key, group);
    if (used.has(card.id)) continue;
    group.available += 1;
    group.cardId ||= card.id;
  }
  return [...groups.values()]
    .filter((g) => g.available > 0)
    .sort((a, b) => a.species.name.localeCompare(b.species.name, 'pt-BR') || a.cardId.localeCompare(b.cardId));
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
