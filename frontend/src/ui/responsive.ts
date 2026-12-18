// Sizes that follow the screen, from small phones to tablets.

/** Text and panels never get wider than this, so lines stay readable on tablets. */
export const MAX_CONTENT_WIDTH = 640;

/** A card thumbnail aims for this width: three on a phone, more on a tablet. */
const CARD_TARGET_WIDTH = 150;

/** How many card thumbnails fit across `width`: never fewer than three, nor more than eight. */
export function gridColumns(width: number): number {
  return Math.min(8, Math.max(3, Math.floor(width / CARD_TARGET_WIDTH)));
}

/** The width of each of `columns` cells across `width`, minus the side padding and the gaps. */
export function cellWidth(width: number, columns: number, padding: number, gap: number): number {
  return (width - 2 * padding - gap * (columns - 1)) / columns;
}
