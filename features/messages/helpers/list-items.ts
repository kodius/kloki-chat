import type { Message } from "../../../lib/zulip/types.ts";
import type { OutboxMessage } from "../store/outbox.ts";
import { topicKey } from "./narrow.ts";

export type ListItem =
  | { kind: "date"; key: string; timestamp: number }
  /** The line above the first message that was unread when the list opened. */
  | { kind: "unreadMarker"; key: string }
  /** In a channel's list: the topic of the messages below it. */
  | { kind: "topic"; key: string; channelId: number; topic: string }
  | {
      kind: "message";
      key: string;
      message: Message;
      /** The first of a run by the same sender: show who wrote it. */
      showSender: boolean;
    }
  | {
      kind: "outbox";
      key: string;
      outbox: OutboxMessage;
      showSender: boolean;
    };

/** Within this, consecutive messages by one sender run together. */
const SENDER_RUN_MS = 5 * 60 * 1000;

const dayKey = (ms: number): string => {
  const date = new Date(ms);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
};

export type ListOptions = {
  /** The line goes above this message. */
  firstUnreadMessageId?: number | null;
  /** Whether the first message here is the conversation's first. */
  haveOldest?: boolean;
  /**
   * Messages that show their sender, and their topic under `topicHeaders`,
   * whatever comes before them.
   */
  runStartIds?: ReadonlySet<number>;
  /** A topic row wherever the topic changes: for a list across topics. */
  topicHeaders?: boolean;
};

/**
 * The rows of a message list, oldest first: a date row where the day changes,
 * then each message, the sender shown at the start of each run.
 *
 * The outbox comes last, written by the self user.
 *
 * **A row never changes because older messages arrived.** The list keeps its
 * place across a prepend only if every row above the screen stays as it was,
 * so the two things that depend on the previous message are settled without
 * it at the top of what is loaded:
 * - No date row above the first message until it is known to be the first of
 *   the conversation. When older messages come, a date row is *added* there
 *   if the day differs, which is an insertion, not a change.
 * - The message that was first when a batch was prepended keeps showing its
 *   sender (`runStartIds`), even if the batch turned out to end with the same
 *   sender a minute earlier.
 * - The first loaded message always has its topic row above it, and keeps it
 *   the same way.
 */
export const buildListItems = (
  messages: Message[],
  outbox: OutboxMessage[],
  selfUserId: number,
  options: ListOptions = {},
): ListItem[] => {
  const items: ListItem[] = [];
  let lastDay: string | null = null;
  let lastSender: number | null = null;
  let lastTime = 0;
  let lastTopic: string | null = null;
  let first = true;

  type Topic = { channelId: number; topic: string; key: string };

  const next = (
    senderId: number,
    ms: number,
    topic: Topic | null,
    forced: boolean,
  ) => {
    const day = dayKey(ms);
    if (day !== lastDay) {
      if (!first || options.haveOldest !== false) {
        items.push({ kind: "date", key: `date-${day}`, timestamp: ms });
      }
      lastDay = day;
      lastSender = null;
      lastTopic = null;
    }
    first = false;
    if (topic) {
      const key = `${topic.channelId}:${topicKey(topic.topic)}`;
      if (key !== lastTopic || forced) {
        items.push({
          kind: "topic",
          key: topic.key,
          channelId: topic.channelId,
          topic: topic.topic,
        });
        lastSender = null;
      }
      lastTopic = key;
    }
    const showSender = senderId !== lastSender || ms - lastTime > SENDER_RUN_MS;
    lastSender = senderId;
    lastTime = ms;
    return showSender;
  };

  for (const message of messages) {
    const forced = options.runStartIds?.has(message.id) ?? false;
    const topic =
      options.topicHeaders && typeof message.stream_id === "number"
        ? {
            channelId: message.stream_id,
            topic: message.subject,
            key: `t-${message.id}`,
          }
        : null;
    let showSender = next(
      message.sender_id,
      message.timestamp * 1000,
      topic,
      forced,
    );
    if (forced) showSender = true;
    if (message.id === options.firstUnreadMessageId) {
      items.push({ kind: "unreadMarker", key: "unread-marker" });
      showSender = true;
    }
    items.push({
      kind: "message",
      key: `m-${message.id}`,
      message,
      showSender,
    });
  }
  for (const entry of outbox) {
    const topic =
      options.topicHeaders && entry.narrow.kind === "topic"
        ? {
            channelId: entry.narrow.channelId,
            topic: entry.narrow.topic,
            key: `to-${entry.localId}`,
          }
        : null;
    const showSender = next(selfUserId, entry.createdAt, topic, false);
    items.push({
      kind: "outbox",
      key: `o-${entry.localId}`,
      outbox: entry,
      showSender,
    });
  }
  return items;
};
