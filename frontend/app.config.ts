import fs from 'node:fs';
import path from 'node:path';
import type {ConfigContext, ExpoConfig} from 'expo/config';

const hasGoogleServices =
  fs.existsSync(path.resolve(process.cwd(), 'google-services.json')) ||
  fs.existsSync(path.resolve(process.cwd(), 'frontend/google-services.json'));

export default ({config}: ConfigContext): ExpoConfig => ({
  ...config,
  name: '여행가봥',
  slug: config.slug ?? 'mytraveldex',
  android: {
    ...config.android,
    ...(hasGoogleServices ? {googleServicesFile: './google-services.json'} : {}),
  },
  plugins: [
    ...(config.plugins ?? []),
    ['expo-notifications', {icon: './assets/icon.png', color: '#7C6CE0'}],
    './plugins/withBundleEnvironment.cjs',
    './plugins/withBoundaryTiles.cjs',
    './plugins/withFontScale.cjs',
    './plugins/withPhotoMetadata.cjs',
    './plugins/withAndroidRelease.cjs',
    '@maplibre/maplibre-react-native',
  ],
});
