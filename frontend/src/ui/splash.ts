// Layout of the opening screen: the cover art is landscape, screens are not, so the art is
// sized from its logo and the logo is centred, whatever the screen's shape.
import geometry from './splash-geometry.json';

/** A box in React Native style terms. */
export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export const SPLASH_BACKGROUND = geometry.nativeBackground;
/** Logo width: most of a portrait screen, limited by the height on wide screens. */
const LOGO_OF_WIDTH = 0.88;
const LOGO_OF_HEIGHT = 0.42;
/** Height of the logo's centre, as a fraction of the screen (a little above the middle). */
const LOGO_AT = 0.46;
const BADGE_OF_WIDTH = 0.72;
const BADGE_OF_LOGO = 0.88;
const BADGE_MARGIN = 0.04; // of the height, above the bottom inset

export function splashLayout(width: number, height: number, bottomInset = 0): { art: Rect; badge: Rect } {
  const logo = Math.min(width * LOGO_OF_WIDTH, height * LOGO_OF_HEIGHT);
  const artWidth = logo / geometry.art.logoWidth;
  const artHeight = artWidth / geometry.art.aspect;
  const art = {
    left: width / 2 - geometry.art.logoCenterX * artWidth,
    top: height * LOGO_AT - geometry.art.logoCenterY * artHeight,
    width: artWidth,
    height: artHeight,
  };
  const badgeWidth = Math.min(width * BADGE_OF_WIDTH, logo * BADGE_OF_LOGO);
  const badgeHeight = badgeWidth / geometry.badge.aspect;
  const badge = {
    left: (width - badgeWidth) / 2,
    top: height - bottomInset - height * BADGE_MARGIN - badgeHeight,
    width: badgeWidth,
    height: badgeHeight,
  };
  return { art, badge };
}
