const { withXcodeProject } = require("@expo/config-plugins");
const fs = require("fs");
const path = require("path");

// expo-share-intent names the extension's Xcode target after the name shown
// in the share sheet, so that name can't be the app's own: the target would
// collide with the app's. This puts the app's name back in the share sheet.
// Listed before expo-share-intent: the mod added first runs last.
const withShareExtensionName = (config, { folder, name }) =>
  withXcodeProject(config, (modConfig) => {
    const file = path.join(
      modConfig.modRequest.platformProjectRoot,
      folder,
      "ShareExtension-Info.plist",
    );
    const plist = fs.readFileSync(file, "utf8");
    const next = plist.replace(
      /(<key>CFBundleDisplayName<\/key>\s*<string>)[^<]*(<\/string>)/,
      `$1${name}$2`,
    );
    if (next === plist) {
      throw new Error(`with-share-extension-name: no display name in ${file}`);
    }
    fs.writeFileSync(file, next);
    return modConfig;
  });

module.exports = withShareExtensionName;
