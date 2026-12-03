import { Stack, useRouter } from "expo-router";
import { AtSign, Check, MessagesSquare } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, View } from "react-native";

import { ScreenFade } from "@/components/ui/screen-fade";
import { FULL_SCREEN_SCROLL } from "@/components/ui/full-screen-scroll";
import { _Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import {
  isResolvedTopic,
  topicDisplayName,
} from "@/features/channels/helpers/topic-display";
import { useTopicActions } from "@/features/channels/hooks/use-topic-actions";
import type { TopicEntry } from "@/features/channels/store/topics";
import {
  channelNarrow,
  narrowPath,
  topicNarrow,
} from "@/features/messages/helpers/narrow";
import { HeaderAction } from "@/features/navigation/components/header-action";
import { UnreadBadge } from "@/features/unreads/components/unread-badge";
import { useThemeColor } from "@/hooks/use-theme-color";
import { cn } from "@/lib/cn";
import { useMessages } from "@/lib/i18n/use-messages";
import { useWatch } from "@/lib/store/use-watch";

/** A channel's topics, the one with the newest message first. */
export const TopicListScreen = (props: { channelId: number }) => {
  const m = useMessages();
  const router = useRouter();
  const store = usePerAccountStore();
  const topicsStore = useWatch(store.topics);
  const muted = useThemeColor("--muted-foreground");
  const { topicActions } = useTopicActions();
  // The store whose fetch failed: a new store starts clean.
  const [failedStore, setFailedStore] = useState<unknown>(null);
  const failed = failedStore === store;
  const { channelId } = props;

  const channel = store.channels.streams.get(channelId);
  const topics = topicsStore.channelTopics(channelId);

  const load = useCallback(() => {
    store.topics.fetch(channelId).catch(() => setFailedStore(store));
  }, [store, channelId]);
  useEffect(load, [load]);

  return (
    <>
      <Stack.Screen
        options={{ title: channel?.name ?? m.channels.unknownChannel }}
      />
      <HeaderAction
        label={m.channels.channelFeed}
        sf="bubble.left.and.bubble.right"
        icon={MessagesSquare}
        onPress={() =>
          router.push(narrowPath(store.accountId, channelNarrow(channelId)))
        }
      />
      {topics ? (
        <ScreenFade>
          <FlatList
            data={topics}
            keyExtractor={(topic) => topic.name.toLowerCase()}
            contentInsetAdjustmentBehavior="automatic"
            {...FULL_SCREEN_SCROLL}
            contentContainerStyle={{ paddingVertical: 8 }}
            renderItem={({ item }) => (
              <TopicRow
                channelId={channelId}
                topic={item}
                onLongPress={() => topicActions(channelId, item.name)}
                onPress={() =>
                  router.push(
                    narrowPath(
                      store.accountId,
                      topicNarrow(channelId, item.name),
                    ),
                  )
                }
              />
            )}
            ListEmptyComponent={
              <EmptyState
                icon={MessagesSquare}
                motif="generic"
                title={m.channels.noTopics}
                description={m.channels.noTopicsDescription}
              />
            }
          />
        </ScreenFade>
      ) : failed ? (
        <View className="flex-1 justify-center">
          <EmptyState
            variant="error"
            motif="loaderror"
            title={m.channels.topicsFailed}
          >
            <_Button
              variant="secondary"
              onPress={() => {
                setFailedStore(null);
                load();
              }}
            >
              {m.common.retry}
            </_Button>
          </EmptyState>
        </View>
      ) : (
        <View className="flex-1 items-center justify-center gap-3">
          <ActivityIndicator color={muted} />
          <_Text variant="muted">{m.channels.topicsLoading}</_Text>
        </View>
      )}
    </>
  );
};

const TopicRow = (props: {
  channelId: number;
  topic: TopicEntry;
  onPress: () => void;
  onLongPress: () => void;
}) => {
  const m = useMessages();
  const store = usePerAccountStore();
  const iconColor = useThemeColor("--muted-foreground");
  const { channelId, topic } = props;
  const narrow = topicNarrow(channelId, topic.name);
  const isMuted = !store.channels.isTopicVisibleInChannel(
    channelId,
    topic.name,
  );
  const isUnnamed = topic.name === "";

  return (
    <Pressable
      onPress={props.onPress}
      onLongPress={props.onLongPress}
      className={cn(
        "min-h-11 flex-row items-center gap-2 px-screen py-2 active:bg-card",
        isMuted && "opacity-50",
      )}
    >
      <View className="w-5 items-center">
        {isResolvedTopic(topic.name) ? (
          <Check
            size={16}
            color={iconColor}
            accessibilityLabel={m.channels.resolved}
          />
        ) : null}
      </View>
      <_Text
        variant="body"
        numberOfLines={3}
        className={cn("flex-1", isUnnamed && "italic")}
      >
        {topicDisplayName(topic.name, store.emptyTopicDisplayName)}
      </_Text>
      {store.unreads.hasMentionInNarrow(narrow.key) ? (
        <AtSign
          size={16}
          color={iconColor}
          accessibilityLabel={m.channels.mentioned}
        />
      ) : null}
      <UnreadBadge count={store.unreads.countInNarrow(narrow.key)} />
    </Pressable>
  );
};
