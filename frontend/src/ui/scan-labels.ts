import type { CatalogIndex } from '@/catalog';
import { EMPTY, POKEDEX, type Reading } from '@/recognition/decide';
import type { Position } from '@/recognition/inputs';

import { ballName } from './balls';

/** What a scanner position shows on screen: the name and, for Pokémon and arenas, the ball. */
export function readingLabel(index: CatalogIndex, reading: Reading | undefined, position: Position): string {
  if (!reading) return '…';
  if (reading.species === EMPTY) return 'vazio';
  if (reading.species === POKEDEX) return 'Pokédex';
  const species = index.species(reading.species);
  const name = species.name.replace(/^Ginásio de /, '');
  // a Gym comes in one ball only; arenas and Pokémon come in several
  return position === 'tree' && species.kind === 'gym' ? name : `${name} · ${ballName(reading.ball)}`;
}
