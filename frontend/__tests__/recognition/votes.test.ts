import { CatalogIndex } from '@/catalog';
import { AGREE, BALL_CLASSES, EMPTY, SPECIES_CLASSES, allowedClasses } from '@/recognition/decide';
import { POSITIONS } from '@/recognition/inputs';
import {
  CAPTURE_FRAMES,
  addFrame,
  allLocked,
  captureDone,
  currentReadings,
  newVotes,
  type FrameScores,
} from '@/recognition/votes';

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
    expect(currentReadings(votes)).toMatchObject({
      tree: { species: 'viridian' },
      top: { species: 'spearow' },
      left: { species: EMPTY },
    });
    expect(allLocked(votes)).toBe(false);
    for (let i = 1; i < AGREE; i++) votes = addFrame(votes, frame({ top: 'top:spearow' }), allowed);
    expect(allLocked(votes)).toBe(true);
    expect(votes.tree.state).toMatchObject({ status: 'locked', reading: { species: 'viridian', ball: 'heavy' } });
  });
});

describe('capture', () => {
  it('ends after its frames, or earlier once every position locks', () => {
    let votes = newVotes();
    expect(captureDone(votes, 0)).toBe(false);
    votes = addFrame(votes, frame({ top: 'top:spearow' }), allowed);
    expect(captureDone(votes, 1)).toBe(false);
    expect(captureDone(votes, CAPTURE_FRAMES)).toBe(true);
    for (let i = 1; i < AGREE; i++) votes = addFrame(votes, frame({ top: 'top:spearow' }), allowed);
    expect(allLocked(votes)).toBe(true);
    expect(captureDone(votes, AGREE)).toBe(true);
  });
});
