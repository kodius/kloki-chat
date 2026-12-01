import { ArrowDown, MessagesSquare } from "lucide-react-native";
import { useRouter } from "expo-router";
import {
  LegendList,
  type LegendListRef,
  type ViewToken,
} from "@legendapp/list/react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { EmptyState } from "@/components/ui/empty-state";
import { GlassSurface } from "@/features/compose/components/glass-surface";
import type { PerAccountStore } from "@/features/account-store/store/per-account-store";
import {
  ContentThemeContext,
  useBuildContentTheme,
} from "@/features/content/components/content-theme";
import type { ContentContext } from "@/features/content/components/message-content";
import { useOpenLink } from "@/features/content/hooks/use-open-link";
import { lightboxQuery } from "@/features/lightbox/helpers/lightbox-params";
import { DateRow } from "@/features/messages/components/date-row";
import { MarkAsReadButton } from "@/features/messages/components/mark-as-read-button";
import { MessageRow } from "@/features/messages/components/message-row";
import { RecipientRow } from "@/features/messages/components/recipient-row";
import { UnreadMarkerRow } from "@/features/messages/components/unread-marker-row";
import {
  buildListItems,
  type ListItem,
} from "@/features/messages/helpers/list-items";
import { formatDateTime } from "@/features/messages/helpers/format-time";
import { isConversation } from "@/features/messages/helpers/narrow";
import { unreadThrough } from "@/features/messages/helpers/unread-through";
import type { MessageListView } from "@/features/messages/store/message-list-view";
import type { OutboxMessage } from "@/features/messages/store/outbox";
import { useThemeColor } from "@/hooks/use-theme-color";
import type { Message } from "@/lib/zulip/types";
import { useLocale } from "@/lib/i18n/use-locale";
import { useMessages } from "@/lib/i18n/use-messages";

type Props = {
  store: PerAccountStore;
  view: MessageListView;
  outbox: OutboxMessage[];
  /** Goes up by one each time the user sends: the list shows the end. */
  sentCount: number;
  /** Whether messages scrolling into view are marked as read. */
  markReadOnScroll: boolean;
  /** Room to leave under the last row, for what floats over the list. */
  bottomInset?: number;
  onLongPressMessage?: (message: Message) => void;
};

/** Further than this from the end, the way back down is offered. */
const FAR_FROM_END = 400;

/** A message counts as seen once at least half of it is on screen. */
const VIEWABILITY = { itemVisiblePercentThreshold: 50, minimumViewTime: 100 };

/**
 * The messages of one narrow, oldest at the top.
 *
 * Opens at the first unread message, or at the bottom when all is read;
 * fetches more at either end as the scroll nears it, keeping what is on
 * screen where it is; and reports the unread messages that scroll into view,
 * to be marked as read.
 */
export const MessageList = ({
  store,
  view,
  outbox,
  sentCount,
  markReadOnScroll,
  bottomInset = 0,
  onLongPressMessage,
}: Props) => {
  const listRef = useRef<LegendListRef>(null);
  useEffect(() => {
    if (sentCount === 0) return;
    // After the row for the new message is laid out.
    const timer = setTimeout(
      () => void listRef.current?.scrollToEnd({ animated: true }),
      50,
    );
    return () => clearTimeout(timer);
  }, [sentCount]);

  // What floats over the end of the list grew (a second line in the compose
  // box): a list that was showing its end keeps showing it.
  useEffect(() => {
    const list = listRef.current;
    const state = list?.getState();
    if (
      state &&
      (state.isAtEnd || state.isWithinMaintainScrollAtEndThreshold)
    ) {
      void list?.scrollToEnd({ animated: false });
    }
  }, [bottomInset]);

  const m = useMessages();
  const spinner = useThemeColor("--muted-foreground");
  const theme = useBuildContentTheme(Platform.OS === "android");

  const firstUnreadId = view.initialAnchorMessageId;
  const items = useMemo(
    () =>
      buildListItems(
        view.messages,
        view.haveNewest ? outbox : [],
        store.selfUserId,
        {
          firstUnreadMessageId: firstUnreadId,
          haveOldest: view.haveOldest,
          runStartIds: view.runStartIds,
          recipientHeaders: isConversation(view.narrow)
            ? undefined
            : view.narrow.kind === "channel"
              ? "topic"
              : "all",
        },
      ),
    [
      view.messages,
      view.haveNewest,
      view.haveOldest,
      view.runStartIds,
      view.narrow,
      outbox,
      store.selfUserId,
      firstUnreadId,
    ],
  );

  // Where to open: at the message a link named, else at the marker above the
  // first unread, when there is one.
  // Fixed at the first render with data; later changes must not move the list.
  const initialIndex = useRef<number | null | undefined>(undefined);
  if (initialIndex.current === undefined && items.length > 0) {
    const target = view.initialTargetMessageId;
    const index = items.findIndex((item) =>
      target === null
        ? item.kind === "unreadMarker"
        : item.kind === "message" && item.message.id === target,
    );
    initialIndex.current = index >= 0 ? index : null;
  }

  const openLink = useOpenLink();
  const router = useRouter();
  const { locale } = useLocale();
  const contentContext = useMemo<ContentContext>(
    () => ({
      realmUrl: store.realmUrl,
      imageHeaders: store.authHeaders,
      selfUserId: store.selfUserId,
      openLink,
      openMedia: (media) =>
        router.push({
          pathname: "/account/[accountId]/lightbox",
          params: { accountId: store.accountId, ...lightboxQuery(media) },
        }),
      formatDateTime: (iso) => formatDateTime(iso, locale),
      spoilerLabel: m.content.spoiler,
      resolveUrl: (url) => {
        try {
          return new URL(url, `${store.realmUrl}/`).toString();
        } catch {
          return url;
        }
      },
    }),
    [
      store.realmUrl,
      store.authHeaders,
      store.selfUserId,
      store.accountId,
      router,
      openLink,
      locale,
      m.content.spoiler,
    ],
  );

  const handleRetry = useCallback(
    (localId: string) => void store.messages.retry(localId),
    [store],
  );

  // Read through a ref: the callback must keep its identity, or the list
  // would be told its viewability handler changed on every new message.
  const messagesRef = useRef(view.messages);
  messagesRef.current = view.messages;
  const markReadRef = useRef(markReadOnScroll);
  markReadRef.current = markReadOnScroll;

  const handleViewable = useCallback(
    ({ changed }: { changed: ViewToken<ListItem>[] }) => {
      if (!markReadRef.current) return;
      let lowestSeen = -1;
      for (const token of changed) {
        if (token.isViewable && token.item.kind === "message") {
          lowestSeen = Math.max(lowestSeen, token.item.message.id);
        }
      }
      if (lowestSeen < 0) return;
      store.messages.readMarker.seen(
        unreadThrough(messagesRef.current, lowestSeen),
      );
    },
    [store],
  );

  const renderItem = useCallback(
    ({ item }: { item: ListItem }) => {
      switch (item.kind) {
        case "date":
          return <DateRow timestamp={item.timestamp} />;
        case "unreadMarker":
          return <UnreadMarkerRow />;
        case "recipient":
          return (
            <RecipientRow narrow={item.narrow} showChannel={item.showChannel} />
          );
        default:
          return (
            <MessageRow
              item={item}
              onRetry={handleRetry}
              onLongPress={onLongPressMessage}
              contentContext={contentContext}
            />
          );
      }
    },
    [handleRetry, contentContext, onLongPressMessage],
  );

  // The list takes a few passes to place itself at its end (render, measure,
  // scroll), and pictures find their sizes on the way: shown at once, that is
  // a list seen jumping into place. It stays unseen until it says it is
  // placed, or for a moment at most, and then fades in.
  const shown = useSharedValue(0);
  const reveal = useCallback(() => {
    shown.value = withTiming(1, { duration: 160 });
  }, [shown]);
  useEffect(() => {
    const timer = setTimeout(reveal, 700);
    return () => clearTimeout(timer);
  }, [reveal]);
  const fade = useAnimatedStyle(() => ({ opacity: shown.value }));

  // Scrolled well up from the end: a button offers the way back down.
  const [farFromEnd, setFarFromEnd] = useState(false);
  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const toEnd =
      contentSize.height - contentOffset.y - layoutMeasurement.height;
    const far = toEnd > FAR_FROM_END;
    if (far !== farFromEnd) setFarFromEnd(far);
  };
  const foreground = useThemeColor("--foreground");

  return (
    <ContentThemeContext.Provider value={theme}>
      <Animated.View style={[{ flex: 1 }, fade]}>
        <LegendList
          ref={listRef}
          onLoad={reveal}
          onScroll={handleScroll}
          scrollEventThrottle={64}
          data={items}
          renderItem={renderItem}
          keyExtractor={(item) => item.key}
          getItemType={(item) => item.kind}
          recycleItems
          estimatedItemSize={90}
          initialScrollIndex={initialIndex.current ?? undefined}
          initialScrollAtEnd={initialIndex.current === null}
          maintainVisibleContentPosition
          maintainScrollAtEnd
          maintainScrollAtEndThreshold={0.2}
          alignItemsAtEnd
          onStartReached={() => void view.fetchOlder()}
          onStartReachedThreshold={1.5}
          onEndReached={() => void view.fetchNewer()}
          onEndReachedThreshold={1.5}
          onViewableItemsChanged={handleViewable}
          viewabilityConfig={VIEWABILITY}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingTop: 12,
            paddingBottom: 12 + bottomInset,
          }}
          // A fixed height, spinner or not: a header that came and went would
          // push the messages down and back up around every fetch.
          ListHeaderComponent={
            <View style={{ height: 44, justifyContent: "center" }}>
              {view.status === "fetchingOlder" ? (
                <ActivityIndicator color={spinner} />
              ) : null}
            </View>
          }
          ListFooterComponent={
            view.haveNewest ? <MarkAsReadButton narrow={view.narrow} /> : null
          }
          ListEmptyComponent={
            <EmptyState
              size="default"
              icon={MessagesSquare}
              motif="generic"
              title={m.conversation.empty}
              description={m.conversation.emptyDescription}
            />
          }
        />
      </Animated.View>
      {farFromEnd ? (
        <Animated.View
          entering={FadeIn.duration(150)}
          exiting={FadeOut.duration(150)}
          className="absolute right-4"
          style={{ bottom: bottomInset + 12 }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={m.conversation.scrollToBottom}
            hitSlop={8}
            // Newer messages than the loaded ones are fetched as the end
            // comes near, so this gets there in a few steps at worst.
            onPress={() =>
              void listRef.current?.scrollToEnd({ animated: true })
            }
          >
            <GlassSurface
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ArrowDown size={22} color={foreground} />
            </GlassSurface>
          </Pressable>
        </Animated.View>
      ) : null}
    </ContentThemeContext.Provider>
  );
};
