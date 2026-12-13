const {withGradleProperties, withDangerousMod} = require('expo/config-plugins');
const fs = require('node:fs');
const path = require('node:path');

const PROGUARD_BLOCK = `# @generated begin traveldex-android-release
-keep class org.maplibre.** { *; }
-keep class expo.modules.** { *; }
-keep class expo.modules.photochooser.** { *; }
-keep class expo.modules.voicepcm.** { *; }
-keep class expo.modules.inappupdate.** { *; }
# @generated end traveldex-android-release`;

function setProp(props, key, value) {
  const existing = props.find(item => item.type === 'property' && item.key === key);
  if (existing) existing.value = value;
  else props.push({type: 'property', key, value});
}

// FR-ANDROID-RELEASE-01: prebuild 이후에도 Release R8·리소스 축소와 네이티브 keep 규칙을 유지한다.
module.exports = config => {
  config = withGradleProperties(config, mod => {
    setProp(mod.modResults, 'android.enableMinifyInReleaseBuilds', 'true');
    setProp(mod.modResults, 'android.enableShrinkResourcesInReleaseBuilds', 'true');
    return mod;
  });
  config = withDangerousMod(config, ['android', mod => {
    const file = path.join(mod.modRequest.platformProjectRoot, 'app/proguard-rules.pro');
    if (fs.existsSync(file)) {
      const current = fs.readFileSync(file, 'utf8');
      const cleaned = current.replace(/# @generated begin traveldex-android-release[\s\S]*?# @generated end traveldex-android-release\n?/g, '').trimEnd();
      fs.writeFileSync(file, `${cleaned}\n\n${PROGUARD_BLOCK}\n`, 'utf8');
    }
    return mod;
  }]);
  return config;
};
