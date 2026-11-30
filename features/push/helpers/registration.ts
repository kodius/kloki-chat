import Storage from "expo-sqlite/kv-store";
import { Platform } from "react-native";

import { globalStore } from "@/features/accounts/store/global-store";
import { notifyHoneybadger } from "@/features/error-reporting/helpers/honeybadger";
import {
  getFcmToken,
  requestNotificationPermission,
} from "@/features/push/helpers/fcm";
import {
  registerPushToken,
  unregisterPushToken,
  type PushTokenKind,
} from "@/lib/zulip/routes/push";

/** Which token each account's server was last given, by account id. */
const REGISTERED_KEY = "push.registered";

const TOKEN_KIND: PushTokenKind = Platform.OS === "ios" ? "apns" : "fcm";

const readRegistered = async (): Promise<Record<string, string>> => {
  try {
    const parsed: unknown = JSON.parse(
      (await Storage.getItemAsync(REGISTERED_KEY)) ?? "{}",
    );
    return typeof parsed === "object" && parsed !== null
      ? (parsed as Record<string, string>)
      : {};
  } catch {
    return {};
  }
};

const writeRegistered = (registered: Record<string, string>): Promise<void> =>
  Storage.setItemAsync(REGISTERED_KEY, JSON.stringify(registered));

let syncing: Promise<void> | null = null;

/**
 * Makes every signed-in account's server know this device's token. Asks for
 * permission the first time. Safe to call often: an account already
 * registered with the current token is skipped, and calls made while one is
 * running share it.
 *
 * Fails quietly where there is no token to be had (a simulator, a phone
 * without Google services): the app works without notifications.
 */
export const syncPushRegistration = (): Promise<void> => {
  syncing ??= (async () => {
    try {
      if (globalStore.accounts.length === 0) return;
      if (!(await requestNotificationPermission())) return;
      const token = await getFcmToken();
      const registered = await readRegistered();
      for (const account of globalStore.accounts) {
        if (registered[account.id] === token) continue;
        const api = globalStore.apiFor(account.id);
        if (!api) continue;
        try {
          await registerPushToken(api, { kind: TOKEN_KIND, token });
          registered[account.id] = token;
        } catch (error) {
          // Tried again the next time the app comes to the front.
          notifyHoneybadger(error, { stage: "push.register" });
        }
      }
      await writeRegistered(registered);
    } catch {
      // No token: see above.
    } finally {
      syncing = null;
    }
  })();
  return syncing;
};

/** Tells an account's server to forget this device, as the account leaves. */
export const unregisterPushForAccount = async (
  accountId: number,
): Promise<void> => {
  const registered = await readRegistered();
  const token = registered[accountId];
  if (!token) return;
  delete registered[accountId];
  await writeRegistered(registered);
  const api = globalStore.apiFor(accountId);
  if (api) await unregisterPushToken(api, { kind: TOKEN_KIND, token });
};
