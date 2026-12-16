// Builds test games from species keys instead of card ids, using the real catalog.
import { catalog, type HalfPosition, type Slot } from '@/catalog';
import type { Host, Player } from '@/scoring';

/** The id of the first card showing `speciesKey` at `position`. */
export function cardFor(speciesKey: string, position: HalfPosition): string {
  for (const card of catalog.cards) {
    const half = card.kind === 'tree' ? (position === 'tree' ? card.tree : undefined) : card.halves[position as Slot];
    if (half?.species === speciesKey) return card.id;
  }
  throw new Error(`no card shows ${speciesKey} at ${position}`);
}

let hostCount = 0;

/** A gym/arena (species key) or a Pokédex (null), with Pokémon species keys per slot. */
export function host(tree: string | null, slots: Partial<Record<Slot, string[]>> = {}, id?: string): Host {
  const cards = (slot: Slot) => (slots[slot] ?? []).map((s) => cardFor(s, slot));
  return {
    id: id ?? `h${++hostCount}`,
    cardId: tree === null ? null : cardFor(tree, 'tree'),
    slots: { top: cards('top'), bottom: cards('bottom'), left: cards('left'), right: cards('right') },
  };
}

export function player(id: string, hosts: Host[], pokecentro = { cardId: 'pc01', cards: 0 }): Player {
  return { id, name: id, hosts, pokecentro };
}
