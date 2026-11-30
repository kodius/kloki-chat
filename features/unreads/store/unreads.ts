import type {
  Message,
  UnreadMessagesSnapshot,
  ZulipEvent,
} from "../../../lib/zulip/types.ts";
import type { ChannelStore } from "../../channels/store/channel-store.ts";
import {
  dmNarrow,
  hasMentionFlag,
  MENTION_FLAGS,
  narrowOfMessage,
  topicNarrow,
  type Narrow,
  type SendableNarrow,
} from "../../messages/helpers/narrow.ts";

export type UnreadConversation = {
  narrow: SendableNarrow;
  count: number;
  lastUnreadId: number;
  hasMention: boolean;
};

type Conversation = {
  narrow: SendableNarrow;
  messageIds: Set<number>;
};

/**
 * Which messages are unread, by conversation.
 *
 * Starts from the register's `unread_msgs` and follows the events. A message
 * that isn't here is read, or unknown: the server leaves out very old unreads
 * (`oldUnreadsMissing`).
 */
export class Unreads {
  /** Conversation key → its unread messages. No empty entries. */
  private readonly conversations = new Map<string, Conversation>();
  /** Message id → the key of the conversation it is in. */
  private readonly locator = new Map<number, string>();
  /** Unread messages that mention the self user, directly or by wildcard. */
  readonly mentions: Set<number>;
  oldUnreadsMissing: boolean;

  private readonly selfUserId: number;
  private readonly channels: ChannelStore;

  constructor(init: {
    initial: UnreadMessagesSnapshot;
    selfUserId: number;
    channels: ChannelStore;
  }) {
    const { initial } = init;
    this.selfUserId = init.selfUserId;
    this.channels = init.channels;
    this.mentions = new Set(initial.mentions);
    this.oldUnreadsMissing = initial.old_unreads_missing;

    for (const entry of initial.streams) {
      this.add(
        topicNarrow(entry.stream_id, entry.topic),
        entry.unread_message_ids,
      );
    }
    for (const entry of initial.pms) {
      this.add(
        dmNarrow([entry.other_user_id], this.selfUserId),
        entry.unread_message_ids,
      );
    }
    for (const entry of initial.huddles) {
      this.add(
        dmNarrow(entry.user_ids_string.split(",").map(Number), this.selfUserId),
        entry.unread_message_ids,
      );
    }
  }

  /** Null when it can't be known: see `oldUnreadsMissing`. */
  isUnread(messageId: number): boolean | null {
    if (this.locator.has(messageId)) return true;
    return this.oldUnreadsMissing ? null : false;
  }

  countInNarrow(narrowKey: string): number {
    return this.conversations.get(narrowKey)?.messageIds.size ?? 0;
  }

  /**
   * For a place that shows the channel among others: a muted channel counts
   * only the topics the user unmuted or follows.
   */
  countInChannel(channelId: number): number {
    return this.countTopics(channelId, (topic) =>
      this.channels.isTopicVisible(channelId, topic),
    );
  }

  /** For a view of the channel itself: all but its muted topics. */
  countInChannelNarrow(channelId: number): number {
    return this.countTopics(channelId, (topic) =>
      this.channels.isTopicVisibleInChannel(channelId, topic),
    );
  }

  /** The number a view of the narrow shows as its unread count. */
  countIn(narrow: Narrow): number {
    switch (narrow.kind) {
      case "combined":
        return this.countInCombinedFeed();
      case "mentions":
        return [...this.mentions].filter((id) => this.locator.has(id)).length;
      case "starred":
        return 0;
      case "channel":
        return this.countInChannelNarrow(narrow.channelId);
      default:
        return this.countInNarrow(narrow.key);
    }
  }

  /** All DMs, and the topics that show across channels. */
  countInCombinedFeed(): number {
    let count = 0;
    for (const { narrow, messageIds } of this.conversations.values()) {
      if (
        narrow.kind === "dm" ||
        this.channels.isTopicVisible(narrow.channelId, narrow.topic)
      ) {
        count += messageIds.size;
      }
    }
    return count;
  }

  /** Every conversation with unread messages, in no particular order. */
  unreadConversations(): UnreadConversation[] {
    return [...this.conversations.values()].map(({ narrow, messageIds }) => {
      let lastUnreadId = 0;
      let hasMention = false;
      for (const id of messageIds) {
        if (id > lastUnreadId) lastUnreadId = id;
        if (this.mentions.has(id)) hasMention = true;
      }
      return { narrow, count: messageIds.size, lastUnreadId, hasMention };
    });
  }

  /**
   * A bulk mark-as-read of everything succeeded, so no old unread message
   * can be missing any more. The messages themselves leave as the events
   * for them arrive.
   */
  handleAllMessagesReadSuccess(): void {
    this.oldUnreadsMissing = false;
  }

  countInDms(): number {
    let count = 0;
    for (const { narrow, messageIds } of this.conversations.values()) {
      if (narrow.kind === "dm") count += messageIds.size;
    }
    return count;
  }

  /** Whether the topic has an unread message that mentions the self user. */
  hasMentionInNarrow(narrowKey: string): boolean {
    for (const id of this.mentions) {
      if (this.locator.get(id) === narrowKey) return true;
    }
    return false;
  }

  /** https://zulip.com/api/get-events#message */
  handleMessage(message: Message): void {
    if (message.flags.includes("read")) return;
    const narrow = narrowOfMessage(message, this.selfUserId);
    if (!narrow) return;
    this.add(narrow, [message.id]);
    if (hasMentionFlag(message.flags)) this.mentions.add(message.id);
  }

  /** https://zulip.com/api/get-events#update_message_flags-add (and -remove) */
  handleUpdateMessageFlagsEvent(event: ZulipEvent): void {
    const ids = Array.isArray(event.messages)
      ? (event.messages as number[])
      : [];
    if (typeof event.flag === "string" && MENTION_FLAGS.has(event.flag)) {
      for (const id of ids) {
        if (event.op === "remove") this.mentions.delete(id);
        else if (this.locator.has(id)) this.mentions.add(id);
      }
      return;
    }
    if (event.flag !== "read") return;

    if (event.op === "add") {
      if (event.all === true) {
        this.conversations.clear();
        this.locator.clear();
        this.mentions.clear();
        this.oldUnreadsMissing = false;
      } else {
        this.remove(ids);
      }
    } else if (event.op === "remove") {
      const details = (event.message_details ?? {}) as Record<
        string,
        {
          type: "private" | "stream";
          mentioned?: boolean;
          user_ids?: number[];
          stream_id?: number;
          topic?: string;
        }
      >;
      for (const id of ids) {
        const detail = details[id];
        if (!detail) continue;
        const narrow =
          detail.type === "stream"
            ? typeof detail.stream_id === "number"
              ? topicNarrow(detail.stream_id, detail.topic ?? "")
              : null
            : dmNarrow(detail.user_ids ?? [], this.selfUserId);
        if (!narrow) continue;
        this.add(narrow, [id]);
        if (detail.mentioned) this.mentions.add(id);
      }
    }
  }

  /** https://zulip.com/api/get-events#delete_message */
  handleDeleteMessageEvent(event: ZulipEvent): void {
    this.remove(
      Array.isArray(event.message_ids)
        ? (event.message_ids as number[])
        : typeof event.message_id === "number"
          ? [event.message_id]
          : [],
    );
  }

  /**
   * https://zulip.com/api/get-events#update_message
   *
   * An edit may add or take away a mention; a move takes the unread messages
   * to their new topic.
   */
  handleUpdateMessageEvent(event: ZulipEvent): void {
    const messageId = event.message_id as number;
    if (Array.isArray(event.flags) && !event.flags.includes("read")) {
      if (hasMentionFlag(event.flags)) this.mentions.add(messageId);
      else this.mentions.delete(messageId);
    }

    const origChannelId = event.stream_id;
    if (typeof origChannelId !== "number") return;
    const newChannelId =
      typeof event.new_stream_id === "number"
        ? event.new_stream_id
        : origChannelId;
    const origTopic = event.orig_subject;
    const newTopic = typeof event.subject === "string" ? event.subject : null;
    // Without the old topic, or with nothing new, nothing moved.
    if (typeof origTopic !== "string") return;
    if (newTopic === null && newChannelId === origChannelId) return;

    const from = topicNarrow(origChannelId, origTopic);
    const moved = (
      Array.isArray(event.message_ids) ? (event.message_ids as number[]) : []
    ).filter((id) => this.locator.get(id) === from.key);
    if (moved.length === 0) return;
    this.remove(moved, { keepMentions: true });
    // The server marks as read what moves to a channel the user isn't in,
    // without an event to say so.
    if (!this.channels.subscriptions.has(newChannelId)) {
      for (const id of moved) this.mentions.delete(id);
      return;
    }
    this.add(topicNarrow(newChannelId, newTopic ?? origTopic), moved);
  }

  private countTopics(
    channelId: number,
    include: (topic: string) => boolean,
  ): number {
    let count = 0;
    for (const { narrow, messageIds } of this.conversations.values()) {
      if (
        narrow.kind === "topic" &&
        narrow.channelId === channelId &&
        include(narrow.topic)
      ) {
        count += messageIds.size;
      }
    }
    return count;
  }

  private add(narrow: SendableNarrow, messageIds: number[]): void {
    if (messageIds.length === 0) return;
    let conversation = this.conversations.get(narrow.key);
    if (!conversation) {
      conversation = { narrow, messageIds: new Set() };
      this.conversations.set(narrow.key, conversation);
    }
    for (const id of messageIds) {
      conversation.messageIds.add(id);
      this.locator.set(id, narrow.key);
    }
  }

  private remove(
    messageIds: number[],
    options: { keepMentions?: boolean } = {},
  ): void {
    for (const id of messageIds) {
      if (!options.keepMentions) this.mentions.delete(id);
      const key = this.locator.get(id);
      if (key === undefined) continue;
      this.locator.delete(id);
      const conversation = this.conversations.get(key);
      if (!conversation) continue;
      conversation.messageIds.delete(id);
      if (conversation.messageIds.size === 0) this.conversations.delete(key);
    }
  }
}
