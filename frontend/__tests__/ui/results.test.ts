import type { CardScore, PlayerScore } from '@/scoring';
import { best, byPosition, positionOf, POSITIONS } from '@/ui/results';

const card = (instanceId: string, points: number): CardScore => ({ instanceId, cardId: 'x', speciesKey: 'x', name: 'x', points });

describe('positionOf', () => {
  it('tells the gym from the four sides', () => {
    expect(positionOf(card('h1', 0))).toBe('gym');
    expect(positionOf(card('h1:top:0', 0))).toBe('top');
    expect(positionOf(card('h1:bottom:1', 0))).toBe('bottom');
    expect(positionOf(card('h1:left:0', 0))).toBe('sides');
    expect(positionOf(card('h1:right:2', 0))).toBe('sides');
  });
});

describe('byPosition', () => {
  it('adds the points and cards of each position, up to the total', () => {
    const cards = [
      card('h1', 5),
      card('h1:top:0', 2),
      card('h1:left:0', 3),
      card('h1:right:0', 1),
      card('h2', 4),
      card('h2:bottom:0', 0),
    ];
    const score: PlayerScore = { playerId: 'p', cards, pokecentro: 6, total: 21 };
    const lines = byPosition(score, 3);
    expect(lines.gym).toEqual({ points: 9, cards: 2 });
    expect(lines.top).toEqual({ points: 2, cards: 1 });
    expect(lines.sides).toEqual({ points: 4, cards: 2 });
    expect(lines.bottom).toEqual({ points: 0, cards: 1 });
    expect(lines.pokecentro).toEqual({ points: 6, cards: 3 });
    expect(POSITIONS.reduce((sum, p) => sum + lines[p].points, 0)).toBe(score.total);
  });
});

describe('best', () => {
  it('is the highest value, or none when nobody scored', () => {
    expect(best([3, 7, 7, 0])).toBe(7);
    expect(best([0, 0])).toBeNull();
    expect(best([])).toBeNull();
  });
});
