import type { Subscription } from "../../../lib/zulip/types.ts";
import { compareChannelsByName } from "../../channels/store/channel-store.ts";
import type { DmNarrow, TopicNarrow } from "../../messages/helpers/narrow.ts";
import type { UnreadConversation } from "../../unreads/store/unreads.ts";

export type InboxDm = { narrow: DmNarrow; count: number; hasMention: boolean };

export type InboxTopic = {
  narrow: TopicNarrow;
  count: number;
  hasMention: boolean;
};

export type InboxChannel = {
  subscription: Subscription;
  count: number;
  hasMention: boolean;
  /** The topic with the newest unread message first. */
  topics: InboxTopic[];
};

export type Inbox = { dms: InboxDm[]; channels: InboxChannel[] };

/**
 * The unread conversations as the Inbox lists them: the DMs, the one with
 * the newest unread message first, then the channels, pinned ones first and
 * by name, each with its unread topics.
 *
 * Left out: what is muted, and channels the user isn't in (a message there
 * can stay unread for a moment after leaving).
 */
export const buildInbox = (
  conversations: UnreadConversation[],
  channels: {
    subscriptions: ReadonlyMap<number, Subscription>;
    isTopicVisible: (channelId: number, topic: string) => boolean;
  },
): Inbox => {
  const dms: (InboxDm & { lastUnreadId: number })[] = [];
  const byChannel = new Map<
    number,
    (InboxTopic & { lastUnreadId: number })[]
  >();

  for (const { narrow, count, hasMention, lastUnreadId } of conversations) {
    if (narrow.kind === "dm") {
      dms.push({ narrow, count, hasMention, lastUnreadId });
      continue;
    }
    if (!channels.subscriptions.has(narrow.channelId)) continue;
    if (!channels.isTopicVisible(narrow.channelId, narrow.topic)) continue;
    const topics = byChannel.get(narrow.channelId) ?? [];
    topics.push({ narrow, count, hasMention, lastUnreadId });
    byChannel.set(narrow.channelId, topics);
  }

  const newestFirst = (
    a: { lastUnreadId: number },
    b: { lastUnreadId: number },
  ) => b.lastUnreadId - a.lastUnreadId;

  return {
    dms: dms
      .sort(newestFirst)
      .map(({ narrow, count, hasMention }) => ({ narrow, count, hasMention })),
    channels: [...byChannel.entries()]
      .map(([channelId, topics]) => ({
        subscription: channels.subscriptions.get(channelId) as Subscription,
        count: topics.reduce((sum, topic) => sum + topic.count, 0),
        hasMention: topics.some((topic) => topic.hasMention),
        topics: topics
          .sort(newestFirst)
          .map(({ narrow, count, hasMention }) => ({
            narrow,
            count,
            hasMention,
          })),
      }))
      .sort((a, b) =>
        a.subscription.pin_to_top === b.subscription.pin_to_top
          ? compareChannelsByName(a.subscription, b.subscription)
          : a.subscription.pin_to_top
            ? -1
            : 1,
      ),
  };
};
