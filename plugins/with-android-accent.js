const {
  AndroidConfig,
  withAndroidColors,
  withAndroidColorsNight,
  withAndroidStyles,
} = require("@expo/config-plugins");

const { assignColorValue } = AndroidConfig.Colors;
const { assignStylesValue, getAppThemeGroup } = AndroidConfig.Styles;

/**
 * Gives Android's own controls (dialog buttons, switches, the text cursor)
 * the app's colour instead of the system's default teal.
 * Options: `{ light, dark }`, the primary token of each scheme.
 */
const withAndroidAccent = (config, { light, dark }) => {
  config = withAndroidColors(config, (mod) => {
    mod.modResults = assignColorValue(mod.modResults, {
      name: "colorAccent",
      value: light,
    });
    return mod;
  });
  config = withAndroidColorsNight(config, (mod) => {
    mod.modResults = assignColorValue(mod.modResults, {
      name: "colorAccent",
      value: dark,
    });
    return mod;
  });
  return withAndroidStyles(config, (mod) => {
    mod.modResults = assignStylesValue(mod.modResults, {
      add: true,
      parent: getAppThemeGroup(),
      name: "colorAccent",
      value: "@color/colorAccent",
    });
    return mod;
  });
};

module.exports = withAndroidAccent;
