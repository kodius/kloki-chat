import { Stack, useRouter } from "expo-router";
// Not in expo-router's public entry; the hook itself is react-navigation's.
import { useHeaderHeight } from "expo-router/build/react-navigation/elements";
import { List } from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { _Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import type { PerAccountStore } from "@/features/account-store/store/per-account-store";
import { topicDisplayName } from "@/features/channels/helpers/topic-display";
import { conversationTitle } from "@/features/dms/helpers/conversation-title";
import { composeRequests } from "@/features/compose/helpers/compose-requests";
import { messageActionsHref } from "@/features/message-actions/components/message-actions-screen";
import { ComposeBox } from "@/features/compose/components/compose-box";
import { MessageList } from "@/features/messages/components/message-list";
import {
  PERF_HUD_ENABLED,
  PerfHud,
} from "@/features/messages/components/perf-hud";
import {
  isConversation,
  narrowPath,
  otherRecipientIds,
  type Narrow,
} from "@/features/messages/helpers/narrow";
import { useMessageListView } from "@/features/messages/hooks/use-message-list-view";
import { appliesToNarrow } from "@/features/settings/helpers/narrow-settings";
import { useSettings } from "@/features/settings/hooks/use-settings";
import { HeaderAction } from "@/features/navigation/components/header-action";
import { useThemeColor } from "@/hooks/use-theme-color";
import { interpolate } from "@/lib/i18n/interpolate";
import type { Messages } from "@/lib/i18n/types";
import { useMessages } from "@/lib/i18n/use-messages";
import { useWatch } from "@/lib/store/use-watch";
import type { Message } from "@/lib/zulip/types";

const EMPTY: Message[] = [];

/** What the header and the compose box call the narrow. */
const describe = (
  store: PerAccountStore,
  narrow: Narrow,
  m: Messages,
): { title: string; placeholder: string } => {
  if (narrow.kind === "dm") {
    const title = conversationTitle(store, narrow, m.dms.you);
    return {
      title,
      placeholder:
        otherRecipientIds(narrow, store.selfUserId).length === 0
          ? m.conversation.composePlaceholderSelf
          : interpolate(m.conversation.composePlaceholder, { name: title }),
    };
  }
  if (narrow.kind === "combined") {
    return { title: m.feed.title, placeholder: "" };
  }
  if (narrow.kind === "mentions") {
    return { title: m.feed.mentions, placeholder: "" };
  }
  if (narrow.kind === "starred") {
    return { title: m.feed.starred, placeholder: "" };
  }
  const channel =
    store.channels.streams.get(narrow.channelId)?.name ??
    m.channels.unknownChannel;
  if (narrow.kind === "channel") {
    return {
      title: channel,
      placeholder: interpolate(m.conversation.composeChannelPlaceholder, {
        name: channel,
      }),
    };
  }
  const topic = topicDisplayName(narrow.topic, store.emptyTopicDisplayName);
  return {
    title: topic,
    placeholder: interpolate(m.conversation.composeTopicPlaceholder, {
      channel,
      topic,
    }),
  };
};

/**
 * The messages of one narrow, newest at the bottom, older ones fetched as the
 * user scrolls up, and the box to write in. In a channel's narrow the box
 * asks for the topic too; a view across channels and DMs has no box, as there
 * is no one place a message from it would go.
 */
export const ConversationScreen = (props: {
  narrow: Narrow;
  /** A message to open at: the one a followed link pointed to. */
  nearMessageId?: number | null;
}) => {
  const m = useMessages();
  const router = useRouter();
  const headerHeight = useHeaderHeight();
  const store = usePerAccountStore();
  const { narrow } = props;
  const view = useMessageListView(store, narrow, props.nearMessageId ?? null);
  const outbox = useWatch(store.messages.outbox);
  const spinner = useThemeColor("--muted-foreground");
  const settings = useSettings();
  const insets = useSafeAreaInsets();
  const [sentCount, setSentCount] = useState(0);
  const [editingMessageId, setEditingMessageId] = useState<number | null>(null);

  const { title, placeholder } = describe(store, narrow, m);

  const pending = useMemo(
    () => outbox.forNarrow(narrow),
    // The outbox is read through its version; the narrow is its key.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see above
    [outbox.version, narrow.key],
  );

  const status = view?.status ?? "unstarted";
  const loading = status === "unstarted" || status === "fetchingInitial";
  // A view across conversations has nowhere for a message to go.
  const composeNarrow =
    narrow.kind === "channel" || isConversation(narrow) ? narrow : null;

  const handleLongPress = (message: Message) =>
    router.push(messageActionsHref(store.accountId, message.id, narrow));

  // What the sheet of a message's actions asked of this conversation.
  const [insertion, setInsertion] = useState<{ text: string } | null>(null);
  useEffect(
    () =>
      composeRequests.subscribe(() => {
        for (const request of composeRequests.take(narrow.key)) {
          if (request.kind === "edit") setEditingMessageId(request.messageId);
          else setInsertion({ text: request.text });
        }
      }),
    [narrow.key],
  );

  const [composeHeight, setComposeHeight] = useState(0);

  // The topic was renamed or moved while open: go where it went.
  const movedTo = view?.movedTo ?? null;
  useEffect(() => {
    if (movedTo) router.replace(narrowPath(store.accountId, movedTo));
  }, [movedTo, router, store.accountId]);

  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
      className="flex-1 bg-background"
    >
      <Stack.Screen options={{ title }} />
      {narrow.kind === "channel" ? (
        <HeaderAction
          label={m.channels.topics}
          sf="list.bullet"
          icon={List}
          onPress={() =>
            router.push(
              `/account/${store.accountId}/channel/${narrow.channelId}/topics`,
            )
          }
        />
      ) : null}

      <View className="flex-1">
        {loading ? (
          <View className="flex-1 items-center justify-center gap-3">
            <ActivityIndicator color={spinner} />
            <_Text variant="muted">{m.conversation.loading}</_Text>
          </View>
        ) : status === "failed" ? (
          <View className="flex-1 justify-center">
            <EmptyState
              variant="error"
              motif="loaderror"
              title={m.conversation.loadFailed}
            >
              <_Button variant="secondary" onPress={() => view?.fetchInitial()}>
                {m.common.retry}
              </_Button>
            </EmptyState>
          </View>
        ) : (
          view && (
            <MessageList
              store={store}
              view={view}
              outbox={pending}
              sentCount={sentCount}
              bottomInset={composeNarrow ? composeHeight : insets.bottom}
              onLongPressMessage={handleLongPress}
              markReadOnScroll={appliesToNarrow(
                settings.markReadOnScroll,
                narrow,
              )}
            />
          )
        )}

        {composeNarrow ? (
          // Over the messages, which scroll on under it.
          <View
            className="absolute inset-x-0 bottom-0"
            onLayout={(event) =>
              setComposeHeight(event.nativeEvent.layout.height)
            }
          >
            <ComposeBox
              narrow={composeNarrow}
              placeholder={placeholder}
              messages={view?.messages ?? EMPTY}
              editingMessageId={editingMessageId}
              onEditingDone={() => setEditingMessageId(null)}
              onSent={() => setSentCount((count) => count + 1)}
              insertion={insertion}
            />
          </View>
        ) : null}
      </View>
      {PERF_HUD_ENABLED ? <PerfHud /> : null}
    </KeyboardAvoidingView>
  );
};
