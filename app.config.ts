import * as fs from "node:fs";
import * as path from "node:path";

import { ConfigContext, ExpoConfig } from "expo/config";

// Layers env-conditional overrides on top of app.json. Non-production builds
// get the hazard-stripe icon so they're visually impossible to confuse with
// production. Name/bundle id/expo.name are untouched.
//
// Source of truth: EXPO_PUBLIC_ENVIRONMENT (staging | production). Missing or
// unrecognized values fall back to staging so local dev "just works".

const DEV_ICON_PNG = "./assets/images/icon-dev.png";

const exists = (relative: string) =>
  fs.existsSync(path.join(__dirname, relative));

export default ({ config }: ConfigContext): Partial<ExpoConfig> => {
  const environment = process.env.EXPO_PUBLIC_ENVIRONMENT;
  const isProd = environment === "production";

  if (isProd) {
    return config;
  }

  const devIcon = exists(DEV_ICON_PNG) ? DEV_ICON_PNG : undefined;

  return {
    ...config,
    icon: devIcon ?? config.icon,
    ios: {
      ...config.ios,
      icon: devIcon ?? config.ios?.icon,
    },
    android: {
      ...config.android,
      adaptiveIcon: {
        ...config.android?.adaptiveIcon,
        foregroundImage:
          devIcon ?? config.android?.adaptiveIcon?.foregroundImage,
      },
    },
  };
};
