import { Stack } from "expo-router";
// Not in expo-router's public entry; the hook itself is react-navigation's.
import { useHeaderHeight } from "expo-router/build/react-navigation/elements";
import { useMemo } from "react";
import { ActivityIndicator, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";

import { _Button } from "@/components/ui/button";
import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { conversationTitle } from "@/features/dms/helpers/conversation-title";
import { ComposeBox } from "@/features/messages/components/compose-box";
import { MessageList } from "@/features/messages/components/message-list";
import {
  PERF_HUD_ENABLED,
  PerfHud,
} from "@/features/messages/components/perf-hud";
import {
  otherRecipientIds,
  type DmNarrow,
} from "@/features/messages/helpers/narrow";
import { useMessageListView } from "@/features/messages/hooks/use-message-list-view";
import { useThemeColor } from "@/hooks/use-theme-color";
import { interpolate } from "@/lib/i18n/interpolate";
import { useMessages } from "@/lib/i18n/use-messages";
import { useWatch } from "@/lib/store/use-watch";

/**
 * One DM conversation: its messages, newest at the bottom, older ones fetched
 * as the user scrolls up, and the box to write in.
 */
export const ConversationScreen = (props: { narrow: DmNarrow }) => {
  const m = useMessages();
  const headerHeight = useHeaderHeight();
  const store = usePerAccountStore();
  const view = useMessageListView(store, props.narrow);
  const outbox = useWatch(store.messages.outbox);
  const spinner = useThemeColor("--muted-foreground");

  const title = conversationTitle(store, props.narrow, m.dms.you);
  const others = otherRecipientIds(props.narrow, store.selfUserId);

  const pending = useMemo(
    () => outbox.forNarrow(props.narrow.key),
    // The outbox is read through its version.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see above
    [outbox.version, props.narrow.key],
  );

  const placeholder =
    others.length === 0
      ? m.conversation.composePlaceholderSelf
      : interpolate(m.conversation.composePlaceholder, { name: title });

  const status = view?.status ?? "unstarted";
  const loading = status === "unstarted" || status === "fetchingInitial";

  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
      className="flex-1 bg-background"
    >
      <Stack.Screen options={{ title }} />

      {loading ? (
        <View className="flex-1 items-center justify-center gap-3">
          <ActivityIndicator color={spinner} />
          <_Text variant="muted">{m.conversation.loading}</_Text>
        </View>
      ) : status === "failed" ? (
        <View className="flex-1 items-center justify-center gap-4 px-screen">
          <_Text variant="muted" className="text-center">
            {m.conversation.loadFailed}
          </_Text>
          <_Button variant="secondary" onPress={() => view?.fetchInitial()}>
            {m.common.retry}
          </_Button>
        </View>
      ) : (
        view && <MessageList store={store} view={view} outbox={pending} />
      )}

      <ComposeBox
        placeholder={placeholder}
        onSend={(content) => store.messages.sendMessage(props.narrow, content)}
      />
      {PERF_HUD_ENABLED ? <PerfHud /> : null}
    </KeyboardAvoidingView>
  );
};
