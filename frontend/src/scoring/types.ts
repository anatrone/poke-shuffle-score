import type { Slot } from '@/catalog';

export const SLOTS: readonly Slot[] = ['top', 'bottom', 'left', 'right'];

/** A gym, arena or Pokédex in a player's field, with the Pokémon attached to its 4 edges. */
export interface Host {
  id: string;
  /** Tree card id (gym or arena). null = Pokédex: a card played face down. */
  cardId: string | null;
  /** Card ids per edge; the visible half is the one matching the slot. Stacks keep play order. */
  slots: Record<Slot, string[]>;
}

export interface Pokecentro {
  /** Pokécentro card id (pc01–pc10). */
  cardId: string;
  /** Number of cards tucked under it. */
  cards: number;
}

export interface Player {
  id: string;
  name: string;
  hosts: Host[];
  pokecentro: Pokecentro;
}

export interface Game {
  players: Player[];
  /** Points typed by hand for cards with a `manual` rule, keyed by card instance id. */
  manualPoints?: Record<string, number>;
}

export interface CardScore {
  /** `<hostId>` for the host card, `<hostId>:<slot>:<index>` for a Pokémon. */
  instanceId: string;
  cardId: string;
  speciesKey: string;
  name: string;
  points: number;
}

export interface PlayerScore {
  playerId: string;
  total: number;
  cards: CardScore[];
  pokecentro: number;
}
