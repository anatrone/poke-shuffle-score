import type { ConfigContext, ExpoConfig } from 'expo/config';

import { version } from './package.json';

// APP_VARIANT is set per EAS build profile (eas.json):
//   development → local dev client, preview → test APK (v*-dev tags), production → Google Play (v*-prod tags)
const VARIANTS = {
  development: { name: 'Poke Shuffle (Local)', packageSuffix: '.local' },
  preview: { name: 'Poke Shuffle (Dev)', packageSuffix: '.dev' },
  production: { name: 'Poke Shuffle Score', packageSuffix: '' },
} as const;

export default ({ config }: ConfigContext): ExpoConfig => {
  const variant = process.env.APP_VARIANT ?? 'development';
  const current = VARIANTS[variant as keyof typeof VARIANTS] ?? VARIANTS.development;

  return {
    ...config,
    name: current.name,
    slug: config.slug ?? 'poke-shuffle-score',
    version,
    android: {
      ...config.android,
      package: `com.anatrone.pokeshufflescore${current.packageSuffix}`,
    },
  };
};
