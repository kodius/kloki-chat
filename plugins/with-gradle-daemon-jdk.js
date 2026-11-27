const fs = require("fs");
const path = require("path");
const { withDangerousMod } = require("@expo/config-plugins");

// The Expo template pins the Gradle daemon to JDK 25. AGP runs the Prefab CLI
// on that JVM, which since JDK 24 prints a "restricted method" warning on
// System.loadLibrary, and AGP fails any configureCMake task that sees stderr
// output from Prefab (first hit: react-native-worklets). JDK 17 prints nothing.
const DAEMON_JDK = 17;

const withGradleDaemonJdk = (config) => {
  return withDangerousMod(config, [
    "android",
    (modConfig) => {
      const file = path.join(
        modConfig.modRequest.platformProjectRoot,
        "gradle",
        "gradle-daemon-jvm.properties",
      );
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, `toolchainVersion=${DAEMON_JDK}\n`);
      return modConfig;
    },
  ]);
};

module.exports = withGradleDaemonJdk;
