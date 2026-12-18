import type { ConfigContext } from 'expo/config';

import appConfig, { androidVersionCode } from '../app.config';
import { version } from '../package.json';

const base = { name: 'base', slug: 'poke-shuffle-score', android: {} } as ConfigContext['config'];

function configFor(variant?: string) {
  const previous = process.env.APP_VARIANT;
  if (variant === undefined) delete process.env.APP_VARIANT;
  else process.env.APP_VARIANT = variant;
  const result = appConfig({ config: base } as ConfigContext);
  process.env.APP_VARIANT = previous;
  return result;
}

describe('app.config variants', () => {
  it('uses the package.json version', () => {
    expect(configFor('production').version).toBe(version);
  });

  it.each([
    ['production', 'Poke Shuffle Score', 'com.anatrone.pokeshufflescore'],
    ['preview', 'Poke Shuffle (Dev)', 'com.anatrone.pokeshufflescore.dev'],
    ['development', 'Poke Shuffle (Local)', 'com.anatrone.pokeshufflescore.local'],
  ])('%s → %s (%s)', (variant, name, pkg) => {
    const config = configFor(variant);
    expect(config.name).toBe(name);
    expect(config.android?.package).toBe(pkg);
  });

  it('falls back to the local variant when APP_VARIANT is missing or unknown', () => {
    expect(configFor(undefined).android?.package).toBe('com.anatrone.pokeshufflescore.local');
    expect(configFor('staging').android?.package).toBe('com.anatrone.pokeshufflescore.local');
  });
});

describe('androidVersionCode', () => {
  it('defaults to 1 for local builds', () => {
    expect(androidVersionCode(undefined)).toBe(1);
    expect(androidVersionCode('')).toBe(1);
  });

  it('uses the CI build number', () => {
    expect(androidVersionCode('42')).toBe(42);
  });

  it.each(['0', '-3', '1.5', 'abc'])('rejects %p', (value) => {
    expect(() => androidVersionCode(value)).toThrow(/positive integer/);
  });
});

describe('app.json', () => {
  it('does not export a web server: the release build would run the app in Node and fail', () => {
    const { expo } = require('../app.json') as { expo: { web?: { output?: string } } };
    expect(expo.web?.output).not.toBe('server');
  });

  it('shrinks release APKs: R8, unused resources removed, compressed native libraries', () => {
    const { expo } = require('../app.json') as { expo: { plugins: (string | [string, unknown])[] } };
    const plugin = expo.plugins.find((p) => Array.isArray(p) && p[0] === 'expo-build-properties');
    expect(plugin?.[1]).toMatchObject({
      android: { enableMinifyInReleaseBuilds: true, enableShrinkResourcesInReleaseBuilds: true, useLegacyPackaging: true },
    });
  });

  it('asks for the camera', () => {
    const { expo } = require('../app.json') as { expo: { android: { permissions: string[] } } };
    expect(expo.android.permissions).toEqual(['android.permission.CAMERA']);
  });

  it('targets Android 8.0+: the scanner reads camera frames from hardware buffers (API 26)', () => {
    const { expo } = require('../app.json') as { expo: { plugins: (string | [string, unknown])[] } };
    const plugin = expo.plugins.find((p) => Array.isArray(p) && p[0] === 'expo-build-properties');
    expect(plugin?.[1]).toMatchObject({ android: { minSdkVersion: 26 } });
  });
});
