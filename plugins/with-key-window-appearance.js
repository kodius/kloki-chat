const { withAppDelegate } = require("@expo/config-plugins");

// Under the iOS scene lifecycle (expo-build-properties `enableSceneSupport`,
// which iOS 27 needs to show the app at all), RN's Appearance module reads the
// trait collection before the app has a window and answers "light" in dark
// mode. Reading the key window's style instead gives the real one.
const LINE = "RCTUseKeyWindowForSystemStyle(true)";

const withKeyWindowAppearance = (config) =>
  withAppDelegate(config, (modConfig) => {
    let contents = modConfig.modResults.contents;
    if (!contents.includes(LINE)) {
      contents = contents.replace(
        "let delegate = ReactNativeDelegate()",
        `${LINE}\n    let delegate = ReactNativeDelegate()`,
      );
    }
    modConfig.modResults.contents = contents;
    return modConfig;
  });

module.exports = withKeyWindowAppearance;
