import { CARD_RATIO } from './card-geometry';

/**
 * Sizes for the cross-shaped gym editor: the gym in the middle, top/bottom halves above and below it,
 * left/right halves beside it. Everything is derived from the width available.
 */
export function crossLayout(availableWidth: number, availableHeight = Infinity) {
  // the row is: left half (W/2) + gym (W) + right half (W/2) = 2W, plus 2 gaps
  const gap = 6;
  const byWidth = (availableWidth - gap * 2) / 2;
  // the column is: top half (H/2) + gym (H) + bottom half (H/2) = 2H, plus 2 gaps, with H = W * CARD_RATIO
  const byHeight = (availableHeight - gap * 2) / (2 * CARD_RATIO);
  const cardWidth = Math.floor(Math.min(byWidth, byHeight));
  return { cardWidth, gap };
}
