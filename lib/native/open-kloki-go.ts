import { Linking, Platform } from "react-native";

const KLOKI_GO_URL = "klokimobile://";
const STORE_URL =
  Platform.OS === "ios"
    ? "https://apps.apple.com/app/id6762602526"
    : "https://play.google.com/store/apps/details?id=com.kodius.kloki";

/**
 * Opens Kloki GO, Kloki's own app, or its store page when it isn't
 * installed. GO keeps its own sign-in, so nothing is handed over.
 */
export const openKlokiGo = async (): Promise<void> => {
  try {
    await Linking.openURL(KLOKI_GO_URL);
  } catch {
    await Linking.openURL(STORE_URL).catch(() => {});
  }
};
