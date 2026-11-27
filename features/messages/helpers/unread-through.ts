import type { Message } from "../../../lib/zulip/types.ts";

/**
 * The unread messages to mark as read once `lowestSeenId` has been seen: that
 * one, and every loaded one before it.
 *
 * Reading is top to bottom, so a message further down the screen means the
 * ones above it were passed, even when a fast scroll never let them settle.
 * Marking only what settled would leave unread islands behind a fling.
 */
export const unreadThrough = (
  messages: Message[],
  lowestSeenId: number,
): number[] => {
  const ids: number[] = [];
  for (const message of messages) {
    if (message.id > lowestSeenId) break;
    if (!message.flags.includes("read")) ids.push(message.id);
  }
  return ids;
};
