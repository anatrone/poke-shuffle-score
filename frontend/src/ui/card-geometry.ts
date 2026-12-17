import type { HalfPosition } from '@/catalog';

/** Height / width of a card image (560 x 870). */
export const CARD_RATIO = 870 / 560;

export interface HalfCrop {
  /** Size of the visible frame. */
  width: number;
  height: number;
  /** Size and offset of the full card image inside the frame. */
  imageWidth: number;
  imageHeight: number;
  offsetX: number;
  offsetY: number;
}

/**
 * How to show one half of a card by clipping the full card image.
 * `cardWidth` is the width of the full card as drawn.
 */
export function halfCrop(position: HalfPosition, cardWidth: number): HalfCrop {
  const imageWidth = cardWidth;
  const imageHeight = cardWidth * CARD_RATIO;
  const full = { imageWidth, imageHeight, offsetX: 0, offsetY: 0 };
  switch (position) {
    case 'tree':
      return { ...full, width: imageWidth, height: imageHeight };
    case 'top':
      return { ...full, width: imageWidth, height: imageHeight / 2 };
    case 'bottom':
      return { ...full, width: imageWidth, height: imageHeight / 2, offsetY: -imageHeight / 2 };
    case 'left':
      return { ...full, width: imageWidth / 2, height: imageHeight };
    case 'right':
      return { ...full, width: imageWidth / 2, height: imageHeight, offsetX: -imageWidth / 2 };
  }
}
