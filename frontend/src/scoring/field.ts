import { CatalogIndex, type Ball, type Expansion, type HalfPosition, type Selector, type Species } from '@/catalog';

import { SLOTS, type Host, type Player } from './types';

/** A visible card in a field: a gym/arena (position "tree") or a Pokémon in a slot. */
export interface FieldCard {
  instanceId: string;
  cardId: string;
  speciesKey: string;
  species: Species;
  ball: Ball | null;
  expansion: Expansion;
  position: HalfPosition;
  /** Index inside the slot stack (0 for host cards). */
  index: number;
  host: FieldHost;
}

export interface FieldHost {
  host: Host;
  /** The visible host card; null for a Pokédex (or a gym that Celebi turned into one). */
  card: FieldCard | null;
  isPokedex: boolean;
  pokemon: FieldCard[];
  /** Extra copies of this gym's type granted by Caterpie. */
  extraGyms: number;
  scoresZero: boolean;
}

export interface Field {
  player: Player;
  hosts: FieldHost[];
  /** Every visible card that scores: host cards first, then Pokémon, in play order. */
  cards: FieldCard[];
  caveCards: number;
}

export function canonicalName(species: Species): string {
  return species.counts_as ?? species.name;
}

export function buildField(player: Player, index: CatalogIndex): Field {
  const hosts: FieldHost[] = player.hosts.map((host) => {
    const fieldHost: FieldHost = {
      host,
      card: null,
      isPokedex: host.cardId === null,
      pokemon: [],
      extraGyms: 0,
      scoresZero: false,
    };
    if (host.cardId !== null) {
      const { card, half, speciesKey, species } = index.half(host.cardId, 'tree');
      fieldHost.card = {
        instanceId: host.id,
        cardId: card.id,
        speciesKey,
        species,
        ball: half.ball,
        expansion: card.expansion,
        position: 'tree',
        index: 0,
        host: fieldHost,
      };
    }
    for (const slot of SLOTS) {
      host.slots[slot].forEach((cardId, i) => {
        const { card, half, speciesKey, species } = index.half(cardId, slot);
        fieldHost.pokemon.push({
          instanceId: `${host.id}:${slot}:${i}`,
          cardId,
          speciesKey,
          species,
          ball: half.ball,
          expansion: card.expansion,
          position: slot,
          index: i,
          host: fieldHost,
        });
      });
    }
    const isGym = fieldHost.card?.species.kind === 'gym';
    for (const p of fieldHost.pokemon) {
      if (isGym && p.species.gym_counts_as_pokedex) {
        fieldHost.card = null;
        fieldHost.isPokedex = true;
      }
      if (p.species.host_gym_scores_zero) fieldHost.scoresZero = true;
    }
    if (fieldHost.card?.species.kind === 'gym') {
      fieldHost.extraGyms = fieldHost.pokemon.filter((p) => p.species.host_gym_counts_double).length;
    }
    return fieldHost;
  });
  const cards = [
    ...hosts.flatMap((h) => (h.card ? [h.card] : [])),
    ...hosts.flatMap((h) => h.pokemon),
  ];
  return { player, hosts, cards, caveCards: player.pokecentro.cards };
}

function isFullyOccupied(host: FieldHost): boolean {
  return SLOTS.every((slot) => host.host.slots[slot].length > 0);
}

/** Whether a visible card matches a card-level selector. `self` resolves `ball:same_as_self`. */
export function matches(card: FieldCard, selector: Selector, self?: FieldCard): boolean {
  const { species } = card;
  if (selector === 'gyms') return species.kind === 'gym';
  if (selector === 'arena') return species.kind === 'arena';
  if (selector === 'pokemon') return species.kind === 'pokemon';
  const [prefix, value] = selector.split(':', 2);
  switch (prefix) {
    case 'type':
      return species.kind === 'pokemon' && (species.types ?? []).includes(value);
    case 'name':
      return species.kind === 'pokemon' && (species.name === value || species.counts_as === value);
    case 'gym':
      return species.kind === 'gym' && species.gym === value;
    case 'ball':
      if (value === 'same_as_self') return self?.ball != null && card.ball === self.ball;
      return card.ball === value;
    case 'expansion':
      return card.expansion === value;
    case 'slot':
      return card.position === value;
    default:
      throw new Error(`selector ${selector} does not apply to a single card`);
  }
}

/** How many times a selector occurs in a field (rules.md section 4). */
export function countSelector(field: Field, selector: Selector, self?: FieldCard): number {
  switch (selector) {
    case 'pokedex':
      return field.hosts.filter((h) => h.isPokedex).length;
    case 'cave_card':
      return field.caveCards;
    case 'full_gym':
      return field.hosts.filter((h) => h.card?.species.kind === 'gym' && isFullyOccupied(h)).length;
  }
  let count = field.cards.filter((c) => matches(c, selector, self)).length;
  if (selector === 'gyms' || selector.startsWith('gym:')) {
    count += field.hosts
      .filter((h) => h.card && matches(h.card, selector))
      .reduce((sum, h) => sum + h.extraGyms, 0);
  }
  return count;
}

/** Sum of the counts of several selectors. */
export function count(field: Field, selectors: Selector[], self?: FieldCard): number {
  return selectors.reduce((sum, s) => sum + countSelector(field, s, self), 0);
}

/** Number of different cards matching any of the selectors: gyms by gym type, Pokémon by name. */
export function countDistinct(field: Field, selectors: Selector[], self?: FieldCard): number {
  const keys = new Set<string>();
  for (const card of field.cards) {
    if (!selectors.some((s) => matches(card, s, self))) continue;
    const { species } = card;
    if (species.kind === 'gym') keys.add(`gym:${species.gym}`);
    else if (species.kind === 'arena') keys.add(`arena:${species.arena}`);
    else keys.add(`name:${canonicalName(species)}`);
  }
  return keys.size;
}
