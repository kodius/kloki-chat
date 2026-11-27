import { useRouter } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useMemo } from "react";
import { ActivityIndicator, FlatList, Pressable, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { _Button } from "@/components/ui/button";
import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { conversationTitle } from "@/features/dms/helpers/conversation-title";
import { ComposeBox } from "@/features/messages/components/compose-box";
import { DateRow } from "@/features/messages/components/date-row";
import { MessageRow } from "@/features/messages/components/message-row";
import { buildListItems } from "@/features/messages/helpers/list-items";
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
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const store = usePerAccountStore();
  const view = useMessageListView(store, props.narrow);
  const outbox = useWatch(store.messages.outbox);
  const spinner = useThemeColor("--muted-foreground");
  const iconColor = useThemeColor("--foreground");

  const title = conversationTitle(store, props.narrow, m.dms.you);
  const others = otherRecipientIds(props.narrow, store.selfUserId);

  // An inverted list: newest first, drawn from the bottom up.
  const items = useMemo(
    () =>
      view?.haveNewest
        ? buildListItems(
            view.messages,
            outbox.forNarrow(props.narrow.key),
            store.selfUserId,
          ).reverse()
        : [],
    // The outbox is read through its version.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see above
    [
      view?.messages,
      view?.haveNewest,
      outbox.version,
      props.narrow.key,
      store.selfUserId,
    ],
  );

  const placeholder =
    others.length === 0
      ? m.conversation.composePlaceholderSelf
      : interpolate(m.conversation.composePlaceholder, { name: title });

  const status = view?.status ?? "unstarted";
  const loading = status === "unstarted" || status === "fetchingInitial";
  const loadingOlder = status === "fetchingOlder" || status === "backoff";

  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1 bg-background">
      <View
        className="flex-row items-center gap-2 border-b border-border px-2 pb-2"
        style={{ paddingTop: insets.top + 4 }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={m.conversation.back}
          hitSlop={8}
          onPress={() => router.back()}
          className="size-10 items-center justify-center"
        >
          <ChevronLeft size={26} color={iconColor} />
        </Pressable>
        <_Text variant="heading" numberOfLines={1} className="flex-1">
          {title}
        </_Text>
      </View>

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
        <FlatList
          inverted
          data={items}
          keyExtractor={(item) => item.key}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingVertical: 12 }}
          onEndReached={() => view?.fetchOlder()}
          onEndReachedThreshold={1}
          // The end of an inverted list is its top: the oldest messages.
          ListFooterComponent={
            loadingOlder ? (
              <ActivityIndicator color={spinner} className="py-4" />
            ) : null
          }
          ListEmptyComponent={
            <_Text
              variant="muted"
              className="px-screen py-8 text-center"
              // Inverted lists draw their empty view upside down too.
              style={{ transform: [{ scaleY: -1 }] }}
            >
              {m.conversation.empty}
            </_Text>
          }
          renderItem={({ item }) =>
            item.kind === "date" ? (
              <DateRow timestamp={item.timestamp} />
            ) : (
              <MessageRow
                item={item}
                onRetry={(localId) => store.messages.retry(localId)}
              />
            )
          }
        />
      )}

      <ComposeBox
        placeholder={placeholder}
        onSend={(content) => store.messages.sendMessage(props.narrow, content)}
      />
    </KeyboardAvoidingView>
  );
};
