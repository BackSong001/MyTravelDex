import type {ConfigContext, ExpoConfig} from 'expo/config';

module.exports = ({config}: ConfigContext): ExpoConfig => ({
  ...config,
  name: '여행가봥',
  slug: config.slug ?? 'mytraveldex',
  plugins: [...(config.plugins ?? []), './plugins/withBundleEnvironment.cjs', './plugins/withBoundaryTiles.cjs', './plugins/withFontScale.cjs', './plugins/withPhotoMetadata.cjs', './plugins/withAndroidRelease.cjs', '@maplibre/maplibre-react-native'],
});
