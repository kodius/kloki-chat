import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useCallback } from "react";
import { Alert, Linking } from "react-native";

import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { classifyLink } from "@/features/content/helpers/classify-link";
import { narrowPath } from "@/features/messages/helpers/narrow";
import { settingsStore } from "@/features/settings/store/settings-store";
import { useMessages } from "@/lib/i18n/use-messages";

/**
 * Follows a link from a message: into the app when it leads to a
 * conversation here, to the system for Kloki's own pages (Kloki GO takes
 * them when installed) and for other schemes, and to a browser for the rest.
 */
export const useOpenLink = (): ((href: string) => void) => {
  const m = useMessages();
  const router = useRouter();
  const store = usePerAccountStore();

  return useCallback(
    (href: string) => {
      const failed = () => Alert.alert(m.content.linkFailedTitle, href);
      const target = classifyLink(href, {
        realmUrl: store.realmUrl,
        selfUserId: store.selfUserId,
        hasChannel: (id) => store.channels.streams.has(id),
        channelIdByName: (name) => {
          for (const channel of store.channels.streams.values()) {
            if (channel.name === name) return channel.stream_id;
          }
          return null;
        },
      });
      if (!target) {
        failed();
        return;
      }
      const openWeb = (url: string) =>
        settingsStore.values.browser === "inApp"
          ? WebBrowser.openBrowserAsync(url)
          : Linking.openURL(url);
      switch (target.kind) {
        case "narrow":
          router.push(
            narrowPath(store.accountId, target.narrow, target.nearMessageId),
          );
          return;
        case "web":
          openWeb(target.url).catch(failed);
          return;
        case "upload":
          store
            .getFileTemporaryUrl(target)
            .then((path) => openWeb(new URL(path, store.realmUrl).toString()))
            .catch(failed);
          return;
        default:
          Linking.openURL(target.url).catch(failed);
      }
    },
    // The store is the same account's for as long as the screen lives; its
    // channels are read when a link is tapped, not when this is made.
    [router, store, m],
  );
};
