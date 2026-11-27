import type { Message } from "../../../lib/zulip/types.ts";
import type { OutboxMessage } from "../store/outbox.ts";

export type ListItem =
  | { kind: "date"; key: string; timestamp: number }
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

/**
 * The rows of a message list, oldest first: a date row where the day changes,
 * then each message, the sender shown at the start of each run.
 *
 * The outbox comes last, written by the self user.
 */
export const buildListItems = (
  messages: Message[],
  outbox: OutboxMessage[],
  selfUserId: number,
): ListItem[] => {
  const items: ListItem[] = [];
  let lastDay: string | null = null;
  let lastSender: number | null = null;
  let lastTime = 0;

  const next = (senderId: number, ms: number) => {
    const day = dayKey(ms);
    if (day !== lastDay) {
      items.push({ kind: "date", key: `date-${day}`, timestamp: ms });
      lastDay = day;
      lastSender = null;
    }
    const showSender = senderId !== lastSender || ms - lastTime > SENDER_RUN_MS;
    lastSender = senderId;
    lastTime = ms;
    return showSender;
  };

  for (const message of messages) {
    const showSender = next(message.sender_id, message.timestamp * 1000);
    items.push({
      kind: "message",
      key: `m-${message.id}`,
      message,
      showSender,
    });
  }
  for (const entry of outbox) {
    const showSender = next(selfUserId, entry.createdAt);
    items.push({
      kind: "outbox",
      key: `o-${entry.localId}`,
      outbox: entry,
      showSender,
    });
  }
  return items;
};
