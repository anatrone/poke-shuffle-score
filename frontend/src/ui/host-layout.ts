/**
 * Sizes for the cross-shaped gym editor: the gym in the middle, top/bottom halves above and below it,
 * left/right halves beside it. Everything is derived from the width available.
 */
export function crossLayout(availableWidth: number) {
  // the row is: left half (W/2) + gym (W) + right half (W/2) = 2W, plus 2 gaps
  const gap = 6;
  const cardWidth = Math.floor((availableWidth - gap * 2) / 2);
  return { cardWidth, gap };
}
