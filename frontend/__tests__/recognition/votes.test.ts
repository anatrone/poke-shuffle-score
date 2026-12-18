import { CatalogIndex } from '@/catalog';
import { AGREE, BALL_CLASSES, EMPTY, SPECIES_CLASSES, allowedClasses } from '@/recognition/decide';
import { POSITIONS } from '@/recognition/inputs';
import { addFrame, allLocked, currentReadings, newVotes, type FrameScores } from '@/recognition/votes';
import { ballName } from '@/ui/balls';
import { readingLabel } from '@/ui/scan-labels';

const index = new CatalogIndex();
const allowed = allowedClasses(index);

function oneHot(classes: string[], name: string): number[] {
  return classes.map((c) => (c === name ? 1 : 0));
}

/** A frame where the Gym reads as Viridian and the slots as given (others empty). */
function frame(slots: Partial<Record<'top' | 'bottom' | 'left' | 'right', string>> = {}): FrameScores {
  const scores = {} as FrameScores;
  for (const p of POSITIONS) {
    const cls = p === 'tree' ? 'tree:viridian' : (slots[p as keyof typeof slots] ?? EMPTY);
    scores[p] = { species: oneHot(SPECIES_CLASSES, cls), balls: oneHot(BALL_CLASSES, 'heavy') };
  }
  return scores;
}

describe('votes', () => {
  it('reads every position of each frame and locks them together', () => {
    let votes = newVotes();
    expect(currentReadings(votes)).toEqual({});
    votes = addFrame(votes, frame({ top: 'top:spearow' }), allowed);
    expect(currentReadings(votes)).toMatchObject({ tree: { species: 'viridian' }, top: { species: 'spearow' }, left: { species: EMPTY } });
    expect(allLocked(votes)).toBe(false);
    for (let i = 1; i < AGREE; i++) votes = addFrame(votes, frame({ top: 'top:spearow' }), allowed);
    expect(allLocked(votes)).toBe(true);
    expect(votes.tree.state).toMatchObject({ status: 'locked', reading: { species: 'viridian', ball: 'heavy' } });
  });
});

describe('labels', () => {
  it('names balls', () => {
    expect(ballName('poke')).toBe('Poké Ball');
    expect(ballName('safari')).toBe('Safari Ball');
    expect(ballName('none')).toBe('sem Pokébola');
    expect(ballName(null)).toBe('sem Pokébola');
  });

  it('shows Gyms by city and the rest with their ball', () => {
    const r = (species: string, ball = 'heavy') => ({ species, ball, confidence: 1 });
    expect(readingLabel(index, undefined, 'top')).toBe('…');
    expect(readingLabel(index, r(EMPTY), 'top')).toBe('vazio');
    expect(readingLabel(index, r('pokedex'), 'tree')).toBe('Pokédex');
    expect(readingLabel(index, r('viridian'), 'tree')).toBe('Viridian');
    expect(readingLabel(index, r('arena_planta', 'level'), 'tree')).toBe('Arena de batalha de Planta · Level Ball');
    expect(readingLabel(index, r('spearow'), 'top')).toBe('Spearow · Heavy Ball');
  });
});
