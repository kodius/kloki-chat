import { useRouter } from "expo-router";
import {
  AtSign,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Users,
} from "lucide-react-native";
import { useMemo, useState } from "react";
import { FlatList, Pressable, View } from "react-native";

import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { ChannelIcon } from "@/features/channels/components/channel-icon";
import {
  isResolvedTopic,
  topicDisplayName,
} from "@/features/channels/helpers/topic-display";
import { useTopicActions } from "@/features/channels/hooks/use-topic-actions";
import { conversationTitle } from "@/features/dms/helpers/conversation-title";
import {
  buildInbox,
  type InboxChannel,
  type InboxDm,
  type InboxTopic,
} from "@/features/inbox/helpers/build-inbox";
import {
  channelNarrow,
  narrowPath,
  otherRecipientIds,
  type Narrow,
} from "@/features/messages/helpers/narrow";
import { UnreadBadge } from "@/features/unreads/components/unread-badge";
import { UserAvatar } from "@/features/users/components/user-avatar";
import { useThemeColor } from "@/hooks/use-theme-color";
import { cn } from "@/lib/cn";
import { interpolate } from "@/lib/i18n/interpolate";
import { useMessages } from "@/lib/i18n/use-messages";

type Row =
  | { kind: "header"; key: string; title: string }
  | { kind: "dm"; key: string; dm: InboxDm }
  | { kind: "channel"; key: string; channel: InboxChannel; collapsed: boolean }
  | { kind: "topic"; key: string; topic: InboxTopic };

const AVATAR_SIZE = 32;

/**
 * What is unread, by conversation: the DMs, then each channel with its
 * topics. A channel's topics fold away under its row.
 */
export const InboxScreen = () => {
  const m = useMessages();
  const router = useRouter();
  const store = usePerAccountStore();
  const muted = useThemeColor("--muted-foreground");
  const { topicActions, channelActions } = useTopicActions();
  const [collapsed, setCollapsed] = useState<ReadonlySet<number>>(new Set());

  const rows = useMemo(() => {
    const inbox = buildInbox(
      store.unreads.unreadConversations(),
      store.channels,
    );
    const rows: Row[] = [];
    if (inbox.dms.length > 0) {
      rows.push({ kind: "header", key: "dms", title: m.inbox.dms });
      for (const dm of inbox.dms) {
        rows.push({ kind: "dm", key: dm.narrow.key, dm });
      }
    }
    for (const channel of inbox.channels) {
      const id = channel.subscription.stream_id;
      const isCollapsed = collapsed.has(id);
      rows.push({
        kind: "channel",
        key: `channel:${id}`,
        channel,
        collapsed: isCollapsed,
      });
      if (isCollapsed) continue;
      for (const topic of channel.topics) {
        rows.push({ kind: "topic", key: topic.narrow.key, topic });
      }
    }
    return rows;
    // The store is read through its version.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see above
  }, [store.version, collapsed, m]);

  const open = (narrow: Narrow) =>
    router.push(narrowPath(store.accountId, narrow));

  const toggle = (channelId: number) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (!next.delete(channelId)) next.add(channelId);
      return next;
    });

  return (
    <FlatList
      data={rows}
      keyExtractor={(row) => row.key}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingBottom: 24, flexGrow: 1 }}
      ListEmptyComponent={
        <View className="flex-1 items-center justify-center gap-2 px-screen pb-24">
          <CheckCheck size={40} color={muted} />
          <_Text variant="heading">{m.inbox.emptyTitle}</_Text>
          <_Text variant="muted" className="text-center">
            {m.inbox.emptyMessage}
          </_Text>
        </View>
      }
      renderItem={({ item }) => {
        switch (item.kind) {
          case "header":
            return (
              <_Text variant="eyebrow" className="px-screen pb-1 pt-4">
                {item.title}
              </_Text>
            );
          case "dm": {
            const others = otherRecipientIds(item.dm.narrow, store.selfUserId);
            return (
              <Pressable
                onPress={() => open(item.dm.narrow)}
                className="flex-row items-center gap-3 px-screen py-2 active:bg-card"
              >
                {others.length > 1 ? (
                  <View
                    className="items-center justify-center rounded-full bg-primary-100"
                    style={{ width: AVATAR_SIZE, height: AVATAR_SIZE }}
                  >
                    <Users size={16} color={muted} />
                  </View>
                ) : (
                  <UserAvatar
                    userId={others[0] ?? store.selfUserId}
                    size={AVATAR_SIZE}
                  />
                )}
                <_Text
                  variant="subheading"
                  numberOfLines={1}
                  className="flex-1"
                >
                  {conversationTitle(store, item.dm.narrow, m.dms.you)}
                </_Text>
                {item.dm.hasMention ? <AtSign size={16} color={muted} /> : null}
                <UnreadBadge count={item.dm.count} />
              </Pressable>
            );
          }
          case "channel": {
            const { subscription } = item.channel;
            const Chevron = item.collapsed ? ChevronRight : ChevronDown;
            return (
              <View className="mt-3 flex-row items-center">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={interpolate(
                    item.collapsed ? m.inbox.expand : m.inbox.collapse,
                    { name: subscription.name },
                  )}
                  hitSlop={8}
                  onPress={() => toggle(subscription.stream_id)}
                  className="h-11 w-10 items-center justify-center pl-2"
                >
                  <Chevron size={18} color={muted} />
                </Pressable>
                <Pressable
                  onPress={() => open(channelNarrow(subscription.stream_id))}
                  onLongPress={() => channelActions(subscription.stream_id)}
                  className="flex-1 flex-row items-center gap-2 py-1.5 pr-screen active:opacity-60"
                >
                  <ChannelIcon
                    channel={subscription}
                    color={subscription.color}
                    size={28}
                  />
                  <_Text
                    variant="subheading"
                    numberOfLines={1}
                    className="flex-1"
                  >
                    {subscription.name}
                  </_Text>
                  {item.collapsed ? (
                    <>
                      {item.channel.hasMention ? (
                        <AtSign size={16} color={muted} />
                      ) : null}
                      <UnreadBadge count={item.channel.count} />
                    </>
                  ) : null}
                </Pressable>
              </View>
            );
          }
          case "topic": {
            const { narrow } = item.topic;
            return (
              <Pressable
                onPress={() => open(narrow)}
                onLongPress={() => topicActions(narrow.channelId, narrow.topic)}
                className="min-h-10 flex-row items-center gap-2 py-1.5 pl-12 pr-screen active:bg-card"
              >
                <_Text
                  variant="body"
                  numberOfLines={2}
                  className={cn("flex-1", narrow.topic === "" && "italic")}
                >
                  {isResolvedTopic(narrow.topic) ? "✔ " : ""}
                  {topicDisplayName(narrow.topic, store.emptyTopicDisplayName)}
                </_Text>
                {item.topic.hasMention ? (
                  <AtSign size={16} color={muted} />
                ) : null}
                <UnreadBadge count={item.topic.count} />
              </Pressable>
            );
          }
        }
      }}
    />
  );
};
