const { withAppBuildGradle } = require("@expo/config-plugins");

const SIGNING_CONFIG = `
    signingConfigs {
        release {
            storeFile findProperty("ANDROID_KEYSTORE_PATH") ? file(findProperty("ANDROID_KEYSTORE_PATH")) : null
            storePassword findProperty("ANDROID_KEYSTORE_PASSWORD") ?: ""
            keyAlias findProperty("ANDROID_KEY_ALIAS") ?: ""
            keyPassword findProperty("ANDROID_KEY_PASSWORD") ?: ""
        }
    }`;

// This comment block is unique to the release buildType in Expo-generated build.gradle
const DEBUG_SIGNING_IN_RELEASE =
  `            // Caution! In production, you need to generate your own keystore file.\n` +
  `            // see https://reactnative.dev/docs/signed-apk-android.\n` +
  `            signingConfig signingConfigs.debug`;

const RELEASE_SIGNING = `            signingConfig signingConfigs.release`;

const withAndroidSigning = (config) => {
  return withAppBuildGradle(config, (modConfig) => {
    let contents = modConfig.modResults.contents;

    // Skip if already injected
    if (contents.includes("ANDROID_KEYSTORE_PATH")) return modConfig;

    // Inject signingConfigs.release block inside android { }
    contents = contents.replace(/android\s*\{/, `android {${SIGNING_CONFIG}`);

    // Replace the Expo placeholder comment + debug signing in the release buildType
    if (contents.includes(DEBUG_SIGNING_IN_RELEASE)) {
      contents = contents.replace(DEBUG_SIGNING_IN_RELEASE, RELEASE_SIGNING);
    }

    modConfig.modResults.contents = contents;
    return modConfig;
  });
};

module.exports = withAndroidSigning;
