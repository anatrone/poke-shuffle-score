import type { Expansion } from './types';

/** Every expansion, in the order the game lists them. */
export const EXPANSIONS: readonly Expansion[] = ['kanto', 'johto', 'hoenn', 'sinnoh', 'promo'];

/** The base game (Liga Kanto) is always played. */
export const BASE_EXPANSION: Expansion = 'kanto';

/**
 * The expansions of a game, base included, in catalog order. Games saved before expansions could be
 * chosen have none stored: they keep every card available.
 */
export function playedExpansions(chosen?: readonly Expansion[]): Expansion[] {
  if (!chosen) return [...EXPANSIONS];
  return EXPANSIONS.filter((e) => e === BASE_EXPANSION || chosen.includes(e));
}
