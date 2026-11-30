import { File, Paths } from "expo-file-system";
import Storage from "expo-sqlite/kv-store";
import { Platform } from "react-native";

import {
  FLUTTER_APP_GROUP,
  flutterDatabaseFiles,
} from "@/features/upgrade/helpers/flutter-database";

const UPGRADED_KEY = "upgraded-from-flutter";

let upgraded = false;

/**
 * Whether this install replaced the Flutter app and nobody has signed in
 * since: the sign-in screen says why the person was signed out.
 */
export const wasUpgradedFromFlutter = (): boolean => upgraded;

/**
 * Deletes what the Flutter app left behind: its database holds the API keys
 * of the accounts that were signed in. Run at every launch, after the
 * accounts are loaded; it finds something only the first time.
 */
export const cleanUpAfterFlutter = async (signedIn: boolean): Promise<void> => {
  let found = false;
  try {
    const files = flutterDatabaseFiles({
      platform: Platform.OS,
      documentDirectory: Paths.document.uri,
      sharedContainer:
        Paths.appleSharedContainers[FLUTTER_APP_GROUP]?.uri ?? null,
    });
    for (const uri of files) {
      const file = new File(uri);
      if (!file.exists) continue;
      file.delete();
      found = true;
    }
  } catch {
    // A file that can't be removed now is tried again at the next launch.
  }

  try {
    if (signedIn) {
      await Storage.removeItemAsync(UPGRADED_KEY);
    } else if (found) {
      await Storage.setItemAsync(UPGRADED_KEY, "1");
      upgraded = true;
    } else {
      upgraded = (await Storage.getItemAsync(UPGRADED_KEY)) !== null;
    }
  } catch {
    upgraded = found;
  }
};
