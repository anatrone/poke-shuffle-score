import geometry from '@/ui/splash-geometry.json';
import { type Rect, splashLayout } from '@/ui/splash';

function logoOf(art: Rect) {
  return {
    x: art.left + geometry.art.logoCenterX * art.width,
    y: art.top + geometry.art.logoCenterY * art.height,
    width: geometry.art.logoWidth * art.width,
  };
}

const SCREENS: [string, number, number][] = [
  ['phone 20:9', 360, 800],
  ['phone 16:9', 360, 640],
  ['foldable', 884, 1104],
  ['tablet', 800, 1280],
  ['tablet landscape', 1280, 800],
];

describe('splashLayout', () => {
  it.each(SCREENS)('keeps the logo whole, centred and large on a %s screen', (_, width, height) => {
    const { art } = splashLayout(width, height);
    const logo = logoOf(art);
    expect(logo.x).toBeCloseTo(width / 2);
    expect(logo.x - logo.width / 2).toBeGreaterThan(0);
    expect(logo.x + logo.width / 2).toBeLessThan(width);
    expect(logo.y / height).toBeGreaterThan(0.4);
    expect(logo.y / height).toBeLessThan(0.55);
    expect(logo.width).toBeGreaterThan(Math.min(width, height) * 0.4);
  });

  it('spans most of a portrait phone with the logo', () => {
    expect(logoOf(splashLayout(360, 800).art).width).toBeCloseTo(360 * 0.88);
  });

  it('keeps the art its own shape', () => {
    const { art, badge } = splashLayout(1280, 800);
    expect(art.width / art.height).toBeCloseTo(geometry.art.aspect);
    expect(badge.width / badge.height).toBeCloseTo(geometry.badge.aspect);
  });

  it.each(SCREENS)('puts the notice at the bottom, centred, below the art, on a %s screen', (_, width, height) => {
    const { art, badge } = splashLayout(width, height, 24);
    expect(badge.left + badge.width / 2).toBeCloseTo(width / 2);
    expect(badge.top + badge.height).toBeLessThanOrEqual(height - 24);
    expect(badge.top).toBeGreaterThan(art.top + art.height * 0.85);
  });
});
