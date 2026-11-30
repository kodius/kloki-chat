import { useEffect, useState, useSyncExternalStore } from "react";

import type { PerAccountStore } from "@/features/account-store/store/per-account-store";
import type { Narrow } from "@/features/messages/helpers/narrow";
import { appliesToNarrow } from "@/features/settings/helpers/narrow-settings";
import { settingsStore } from "@/features/settings/store/settings-store";
import type { MessageListView } from "@/features/messages/store/message-list-view";

const noSubscription = () => () => {};

/**
 * Opens a message list for the screen's narrow, fetches it, and closes it when
 * the screen goes. A new store (after the event queue was lost) gets a new
 * list, fetched afresh. Null for the first frame, before the list is open.
 */
export const useMessageListView = (
  store: PerAccountStore,
  narrow: Narrow,
  /** A message to open at, whatever the settings say. */
  nearMessageId: number | null = null,
): MessageListView | null => {
  const [view, setView] = useState<MessageListView | null>(null);
  const narrowKey = narrow.key;

  useEffect(() => {
    // The setting as it is when the list opens: changing it later doesn't
    // move a list that is already on screen.
    const opened = store.messages.openView(narrow, {
      anchor:
        nearMessageId ??
        (appliesToNarrow(settingsStore.values.visitFirstUnread, narrow)
          ? "first_unread"
          : "newest"),
    });
    // The list is an external resource with a lifetime: opening it is this
    // effect's job, and the screen has to learn which one it got.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- see above
    setView(opened);
    void opened.fetchInitial();
    return () => store.messages.closeView(opened);
    // The narrow is the same narrow for as long as its key is.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see above
  }, [store, narrowKey, nearMessageId]);

  useSyncExternalStore(
    view?.subscribe ?? noSubscription,
    () => view?.version ?? -1,
  );
  return view;
};
