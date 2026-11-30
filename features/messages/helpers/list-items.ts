import type { Message } from "../../../lib/zulip/types.ts";
import type { OutboxMessage } from "../store/outbox.ts";
import { narrowOfMessage, type SendableNarrow } from "./narrow.ts";

export type ListItem =
  | { kind: "date"; key: string; timestamp: number }
  /** The line above the first message that was unread when the list opened. */
  | { kind: "unreadMarker"; key: string }
  /**
   * In a list across conversations: the conversation of the messages below
   * it. In a channel's own list the channel goes without saying.
   */
  | {
      kind: "recipient";
      key: string;
      narrow: SendableNarrow;
      showChannel: boolean;
    }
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
   * Messages that show their sender, and their conversation under
   * `recipientHeaders`, whatever comes before them.
   */
  runStartIds?: ReadonlySet<number>;
  /**
   * A row naming the conversation wherever it changes, for a list across
   * conversations: `topic` in a channel's list, `all` where channels and DMs
   * mix.
   */
  recipientHeaders?: "topic" | "all";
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
 * - The first loaded message always has its conversation's row above it, and
 *   keeps it the same way.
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
  let lastConversation: string | null = null;
  let first = true;
  const headers = options.recipientHeaders;

  const next = (
    senderId: number,
    ms: number,
    conversation: { narrow: SendableNarrow; key: string } | null,
    forced: boolean,
  ) => {
    const day = dayKey(ms);
    if (day !== lastDay) {
      if (!first || options.haveOldest !== false) {
        items.push({ kind: "date", key: `date-${day}`, timestamp: ms });
      }
      lastDay = day;
      lastSender = null;
      lastConversation = null;
    }
    first = false;
    if (headers && conversation) {
      if (conversation.narrow.key !== lastConversation || forced) {
        items.push({
          kind: "recipient",
          key: conversation.key,
          narrow: conversation.narrow,
          showChannel: headers === "all",
        });
        lastSender = null;
      }
      lastConversation = conversation.narrow.key;
    }
    const showSender = senderId !== lastSender || ms - lastTime > SENDER_RUN_MS;
    lastSender = senderId;
    lastTime = ms;
    return showSender;
  };

  for (const message of messages) {
    const forced = options.runStartIds?.has(message.id) ?? false;
    const narrow = headers ? narrowOfMessage(message, selfUserId) : null;
    let showSender = next(
      message.sender_id,
      message.timestamp * 1000,
      narrow && { narrow, key: `r-${message.id}` },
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
    const showSender = next(
      selfUserId,
      entry.createdAt,
      { narrow: entry.narrow, key: `ro-${entry.localId}` },
      false,
    );
    items.push({
      kind: "outbox",
      key: `o-${entry.localId}`,
      outbox: entry,
      showSender,
    });
  }
  return items;
};
