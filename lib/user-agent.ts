import Constants from "expo-constants";
import * as Device from "expo-device";
import { Platform } from "react-native";

const version = Constants.expoConfig?.version ?? "0";
const build =
  Platform.select({
    ios: Constants.expoConfig?.ios?.buildNumber,
    android: Constants.expoConfig?.android?.versionCode?.toString(),
  }) ?? "0";
const os = Platform.OS === "ios" ? "iOS" : "Android";

/** Like `KlokiChat/30.1.0+120 (iOS 27.0)`. The server logs it per request. */
export const USER_AGENT = `KlokiChat/${version}+${build} (${os} ${Device.osVersion ?? ""})`;
