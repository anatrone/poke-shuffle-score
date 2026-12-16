import { CatalogIndex, type Slot } from '@/catalog';

import { buildField, matches, type FieldCard } from './field';
import { SLOTS, type Host, type Player } from './types';

export interface PlacementProblem {
  hostId: string;
  slot?: Slot;
  message: string;
}

function hostProblems(host: Host, index: CatalogIndex): PlacementProblem[] {
  const problems: PlacementProblem[] = [];
  if (host.cardId !== null) {
    const card = index.card(host.cardId);
    if (card.kind !== 'tree') problems.push({ hostId: host.id, message: `${host.cardId} is not a gym or arena card` });
  }
  for (const slot of SLOTS) {
    for (const cardId of host.slots[slot]) {
      const card = index.card(cardId);
      if (card.kind === 'tree' || !card.halves[slot]) {
        problems.push({ hostId: host.id, slot, message: `${cardId} has no ${slot} half` });
      }
    }
  }
  return problems;
}

/** May `card` share its slot with the cards below it? (rules.md section 6) */
function canStack(card: FieldCard, below: FieldCard[]): boolean {
  // allows_stack applies to the whole host: Diglett, or Roselia ("any number of venenoso on this gym")
  const allowed = card.host.pokemon.some((p) => {
    const sel = p.species.allows_stack;
    return sel !== undefined && [card, ...below].every((c) => matches(c, sel));
  });
  if (allowed) return true;
  const under = below[below.length - 1];
  if (card.species.stacks_on && matches(under, card.species.stacks_on)) return true;
  const limit = card.species.stack ?? 1;
  return below.every((c) => c.speciesKey === card.speciesKey) && below.length < limit;
}

/** Checks a field against the placement rules. An empty list means it is valid. */
export function placementProblems(player: Player, index: CatalogIndex = new CatalogIndex()): PlacementProblem[] {
  const problems = player.hosts.flatMap((h) => hostProblems(h, index));
  if (problems.length > 0) return problems;
  for (const host of buildField(player, index).hosts) {
    for (const slot of SLOTS) {
      const stack = host.pokemon.filter((p) => p.position === slot);
      stack.slice(1).forEach((card, i) => {
        if (!canStack(card, stack.slice(0, i + 1))) {
          problems.push({ hostId: host.host.id, slot, message: `${card.species.name} cannot be stacked here` });
        }
      });
    }
  }
  return problems;
}
