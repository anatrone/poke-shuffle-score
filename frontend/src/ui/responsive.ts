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

/** Room the top bar and a peek at what follows take from the height, for a card shown whole. */
const CARD_CHROME = 150;

/**
 * Width to show a whole card (height / width = `ratio`): the screen width minus margins, at
 * most the content width, and short enough to fit the height left under the top bar.
 */
export function cardDisplayWidth(width: number, height: number, ratio: number, margin = 16): number {
  const byWidth = Math.min(width - 2 * margin, MAX_CONTENT_WIDTH);
  const byHeight = (height - CARD_CHROME) / ratio;
  return Math.max(160, Math.min(byWidth, byHeight));
}


/** Gyms across a player's field. The field keeps the content width, so three fit any screen. */
export const FIELD_COLUMNS = 3;
