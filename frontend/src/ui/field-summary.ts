import { playedExpansions, type CatalogIndex, type Expansion } from '@/catalog';
import type { PlayerScore } from '@/scoring';

/** Points of a host card plus every Pokémon on it. */
export function hostPoints(score: PlayerScore | undefined, hostId: string): number {
  if (!score) return 0;
  return score.cards
    .filter((c) => c.instanceId === hostId || c.instanceId.startsWith(`${hostId}:`))
    .reduce((sum, c) => sum + c.points, 0);
}

export interface PokecentroOption {
  cardId: string;
  label: string;
  rule: string;
}

function ruleText(perCard: number, plus?: string, ifEmpty?: number): string {
  const parts = [`${perCard} por carta`];
  if (plus) parts.push(plus);
  if (ifEmpty !== undefined) parts.push(`ou ${ifEmpty} se vazio`);
  return parts.join(', ');
}

/** The base Pokécentro (pc01–pc05 are identical) and, when Sinnoh is played, the Sinnoh ones. */
export function pokecentroOptions(index: CatalogIndex, expansions?: readonly Expansion[]): PokecentroOption[] {
  const played = new Set(playedExpansions(expansions));
  return index.data.other_cards
    .filter((c) => c.kind === 'pokecentro' && (c.id === 'pc01' || c.expansion !== 'kanto') && played.has(c.expansion))
    .map((c) => {
      const s = c.scoring!;
      const plus = s.plus ? `+${s.plus.points} por ${s.plus.of.map((o) => o.split(':')[1]).join('/')}` : undefined;
      return {
        cardId: c.id,
        label: c.expansion === 'kanto' ? 'Pokécentro (base)' : (c.name ?? c.id).replace('Pokécentro da Cidade de ', ''),
        rule: ruleText(s.per_card, plus, s.if_empty),
      };
    });
}
