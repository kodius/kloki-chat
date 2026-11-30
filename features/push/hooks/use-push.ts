import notifee, { EventType } from "@notifee/react-native";
import {
  getInitialNotification,
  getMessaging,
  onMessage,
  onNotificationOpenedApp,
} from "@react-native-firebase/messaging";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { AppState } from "react-native";

import { globalStore } from "@/features/accounts/store/global-store";
import { narrowPath } from "@/features/messages/helpers/narrow";
import { onFcmTokenRefresh } from "@/features/push/helpers/fcm";
import { handlePush } from "@/features/push/helpers/handle-push";
import {
  syncPushRegistration,
  unregisterPushForAccount,
} from "@/features/push/helpers/registration";
import { accountForPush, parsePushData } from "@/features/push/model/payload";
import { useWatch } from "@/lib/store/use-watch";

/**
 * Notifications, for the whole app: keeps every account registered with
 * its server, shows what arrives while the app is open, and opens the
 * conversation of a notification that is tapped, from a cold start too.
 *
 * To be used once, at the root, after the accounts are loaded.
 */
export const usePush = (): void => {
  const router = useRouter();
  const store = useWatch(globalStore);
  const accountCount = store.accounts.length;

  // Registration: when accounts change, when the token does, and each time
  // the app comes to the front (a failed attempt gets another go).
  useEffect(() => {
    globalStore.beforeRemoveAccount = unregisterPushForAccount;
    void syncPushRegistration();
    const stopRefresh = onFcmTokenRefresh(() => void syncPushRegistration());
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") void syncPushRegistration();
    });
    return () => {
      stopRefresh();
      appState.remove();
    };
  }, [accountCount]);

  useEffect(
    () => onMessage(getMessaging(), (message) => void handlePush(message.data)),
    [],
  );

  useEffect(() => {
    const open = (data: Record<string, unknown> | undefined) => {
      const push = parsePushData(data);
      if (push?.kind !== "message") return;
      const account = accountForPush(push, globalStore.accounts);
      if (!account) return;
      router.push(narrowPath(account.id, push.narrow, push.messageId));
    };

    // The app was closed, and a tap opened it.
    void getInitialNotification(getMessaging()).then((message) => {
      if (message) open(message.data);
    });
    void notifee.getInitialNotification().then((initial) => {
      if (initial) open(initial.notification.data);
    });
    // The app was in the background, or in front.
    const stopOpened = onNotificationOpenedApp(getMessaging(), (message) =>
      open(message.data),
    );
    const stopForeground = notifee.onForegroundEvent(({ type, detail }) => {
      if (type === EventType.PRESS) open(detail.notification?.data);
    });
    return () => {
      stopOpened();
      stopForeground();
    };
  }, [router]);
};
