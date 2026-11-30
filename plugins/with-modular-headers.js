const { withPodfile } = require("@expo/config-plugins");

const withModularHeaders = (config) => {
  return withPodfile(config, (modConfig) => {
    if (modConfig.modResults.contents.includes("use_modular_headers!")) {
      return modConfig;
    }
    modConfig.modResults.contents = modConfig.modResults.contents.replace(
      "prepare_react_native_project!",
      "use_modular_headers!\n\nprepare_react_native_project!",
    );
    return modConfig;
  });
};

module.exports = withModularHeaders;
