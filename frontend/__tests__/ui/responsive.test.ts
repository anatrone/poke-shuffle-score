import { cardDisplayWidth, cellWidth, gridColumns, MAX_CONTENT_WIDTH } from '@/ui/responsive';

describe('gridColumns', () => {
  it('keeps three cards across on phones, small or large', () => {
    expect(gridColumns(320)).toBe(3);
    expect(gridColumns(360)).toBe(3);
    expect(gridColumns(411)).toBe(3);
  });

  it('fits more on tablets, up to eight', () => {
    expect(gridColumns(800)).toBe(5);
    expect(gridColumns(1280)).toBe(8);
    expect(gridColumns(2000)).toBe(8);
  });
});

it('splits the width into equal cells', () => {
  const w = cellWidth(400, 3, 16, 8);
  expect(w * 3 + 8 * 2 + 16 * 2).toBeCloseTo(400);
});

it('caps the content width below a tablet', () => {
  expect(MAX_CONTENT_WIDTH).toBeLessThan(800);
});

describe('cardDisplayWidth', () => {
  const RATIO = 870 / 560;

  it('fills the width of a tall phone', () => {
    expect(cardDisplayWidth(411, 900, RATIO)).toBe(411 - 32);
  });

  it('shrinks to fit a short screen', () => {
    const w = cardDisplayWidth(360, 560, RATIO);
    expect(w).toBeLessThan(360 - 32);
    expect(w * RATIO).toBeLessThanOrEqual(560 - 150 + 1e-9);
  });

  it('stays within the content width on a tablet', () => {
    expect(cardDisplayWidth(1280, 1700, RATIO)).toBe(MAX_CONTENT_WIDTH);
  });
});
