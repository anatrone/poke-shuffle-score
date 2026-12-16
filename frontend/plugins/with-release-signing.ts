import { type ConfigPlugin, withAppBuildGradle } from 'expo/config-plugins';

// Signs release builds with the release keystore when CI provides it through environment variables;
// without them (local builds) the release build falls back to the debug key.
export const KEYSTORE_ENV = {
  path: 'ANDROID_KEYSTORE_PATH',
  storePassword: 'ANDROID_KEYSTORE_PASSWORD',
  keyAlias: 'ANDROID_KEY_ALIAS',
  keyPassword: 'ANDROID_KEY_PASSWORD',
} as const;

const RELEASE_SIGNING_CONFIG = `        release {
            if (System.getenv('${KEYSTORE_ENV.path}')) {
                storeFile file(System.getenv('${KEYSTORE_ENV.path}'))
                storePassword System.getenv('${KEYSTORE_ENV.storePassword}')
                keyAlias System.getenv('${KEYSTORE_ENV.keyAlias}')
                keyPassword System.getenv('${KEYSTORE_ENV.keyPassword}')
            }
        }
`;

const RELEASE_SIGNING_SELECTION = `signingConfig System.getenv('${KEYSTORE_ENV.path}') ? signingConfigs.release : signingConfigs.debug`;

/** Adds the release signing config to android/app/build.gradle and uses it for the release build type. */
export function applyReleaseSigning(buildGradle: string): string {
  if (buildGradle.includes(KEYSTORE_ENV.path)) return buildGradle;

  const withSigningConfig = buildGradle.replace(
    /(signingConfigs \{\n)/,
    `$1${RELEASE_SIGNING_CONFIG}`,
  );
  const withReleaseType = withSigningConfig.replace(
    /(buildTypes \{[\s\S]*?release \{[\s\S]*?)signingConfig signingConfigs\.debug/,
    `$1${RELEASE_SIGNING_SELECTION}`,
  );

  if (withSigningConfig === buildGradle || withReleaseType === withSigningConfig) {
    throw new Error('with-release-signing: unexpected android/app/build.gradle layout');
  }
  return withReleaseType;
}

export const withReleaseSigning: ConfigPlugin = (config) =>
  withAppBuildGradle(config, (gradleConfig) => {
    gradleConfig.modResults.contents = applyReleaseSigning(gradleConfig.modResults.contents);
    return gradleConfig;
  });
