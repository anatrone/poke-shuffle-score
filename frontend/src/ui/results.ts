// The results screen's numbers: points split by where the cards sit, as the official game's score sheet does.
import type { Slot } from '@/catalog';
import type { CardScore, PlayerScore } from '@/scoring';

export type ScorePosition = 'gym' | 'top' | 'sides' | 'bottom' | 'pokecentro';

export const POSITION_LABELS: Record<ScorePosition, string> = {
  gym: 'Ginásios',
  top: 'Cima',
  sides: 'Laterais',
  bottom: 'Baixo',
  pokecentro: 'Pokécentro',
};

export const POSITIONS = Object.keys(POSITION_LABELS) as ScorePosition[];

type CardPosition = Exclude<ScorePosition, 'pokecentro'>;

const SLOT_POSITION: Record<Slot, CardPosition> = { top: 'top', bottom: 'bottom', left: 'sides', right: 'sides' };

/** Where a scored card sits: its instance id is `<hostId>` for the gym, `<hostId>:<slot>:<i>` otherwise. */
export function positionOf(card: CardScore): CardPosition {
  const slot = card.instanceId.split(':')[1] as Slot | undefined;
  return slot ? SLOT_POSITION[slot] : 'gym';
}

export interface PositionLine {
  points: number;
  /** Cards there; for the Pokécentro, the cards in it. */
  cards: number;
}

/** A player's points and cards by position; the points add up to the total. */
export function byPosition(score: PlayerScore, pokecentroCards: number): Record<ScorePosition, PositionLine> {
  const out = Object.fromEntries(POSITIONS.map((p) => [p, { points: 0, cards: 0 }])) as Record<ScorePosition, PositionLine>;
  for (const card of score.cards) {
    const line = out[positionOf(card)];
    line.points += card.points;
    line.cards += 1;
  }
  out.pokecentro = { points: score.pokecentro, cards: pokecentroCards };
  return out;
}

/** The best value in a row, to highlight it; none when nobody scored. */
export function best(values: number[]): number | null {
  const top = Math.max(...values);
  return values.length > 0 && top > 0 ? top : null;
}
