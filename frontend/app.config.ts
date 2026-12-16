import 'tsx/cjs'; // lets the Expo config loader import other TypeScript files

import type { ConfigContext, ExpoConfig } from 'expo/config';

import { version } from './package.json';
import { withReleaseSigning } from './plugins/with-release-signing';

// APP_VARIANT is set by the release workflow:
//   development → local builds, preview → test APK (v*-dev tags), production → production APK (v*-prod tags)
const VARIANTS = {
  development: { name: 'Poke Shuffle (Local)', packageSuffix: '.local' },
  preview: { name: 'Poke Shuffle (Dev)', packageSuffix: '.dev' },
  production: { name: 'Poke Shuffle Score', packageSuffix: '' },
} as const;

/** Android versionCode: set by CI (monotonic build number), 1 for local builds. */
export function androidVersionCode(value = process.env.ANDROID_VERSION_CODE): number {
  if (value === undefined || value === '') return 1;
  const code = Number(value);
  if (!Number.isInteger(code) || code < 1) {
    throw new Error(`ANDROID_VERSION_CODE must be a positive integer, got "${value}"`);
  }
  return code;
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const variant = process.env.APP_VARIANT ?? 'development';
  const current = VARIANTS[variant as keyof typeof VARIANTS] ?? VARIANTS.development;

  return withReleaseSigning({
    ...config,
    name: current.name,
    slug: config.slug ?? 'poke-shuffle-score',
    version,
    android: {
      ...config.android,
      package: `com.anatrone.pokeshufflescore${current.packageSuffix}`,
      versionCode: androidVersionCode(),
    },
  });
};
