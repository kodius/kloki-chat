const { withProjectBuildGradle } = require("@expo/config-plugins");

const NOTIFEE_MAVEN_LINE = `        maven { url("$rootDir/../node_modules/@notifee/react-native/android/libs") }`;

const withNotifeeMaven = (config) => {
  return withProjectBuildGradle(config, (modConfig) => {
    if (modConfig.modResults.language !== "groovy") return modConfig;
    if (
      modConfig.modResults.contents.includes(
        "@notifee/react-native/android/libs",
      )
    ) {
      return modConfig;
    }

    const replacements = [
      {
        match: "maven { url 'https://www.jitpack.io' }",
        with: `maven { url 'https://www.jitpack.io' }\n${NOTIFEE_MAVEN_LINE}`,
      },
      {
        match: "google()",
        with: `google()\n${NOTIFEE_MAVEN_LINE}`,
      },
    ];

    for (const replacement of replacements) {
      if (modConfig.modResults.contents.includes(replacement.match)) {
        modConfig.modResults.contents = modConfig.modResults.contents.replace(
          replacement.match,
          replacement.with,
        );
        return modConfig;
      }
    }

    throw new Error(
      "with-notifee-maven: could not find an anchor in android/build.gradle to inject Notifee Maven repo",
    );
  });
};

module.exports = withNotifeeMaven;
