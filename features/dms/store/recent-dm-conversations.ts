import type {
  Message,
  RecentDmConversation,
} from "../../../lib/zulip/types.ts";
import {
  dmNarrow,
  dmNarrowOfMessage,
  type DmNarrow,
} from "../../messages/helpers/narrow.ts";

export type RecentDm = { narrow: DmNarrow; maxMessageId: number };

/**
 * The DM conversations, latest first, by their newest message.
 *
 * Starts from the register's `recent_private_conversations` and moves a
 * conversation to the top on each new message in it.
 */
export class RecentDmConversations {
  /** Latest first. */
  sorted: RecentDm[];
  private readonly selfUserId: number;

  constructor(initial: RecentDmConversation[], selfUserId: number) {
    this.selfUserId = selfUserId;
    this.sorted = initial
      .map((conversation) => ({
        narrow: dmNarrow(conversation.user_ids, selfUserId),
        maxMessageId: conversation.max_message_id,
      }))
      .sort((a, b) => b.maxMessageId - a.maxMessageId);
  }

  handleMessage(message: Message): void {
    const narrow = dmNarrowOfMessage(message, this.selfUserId);
    if (!narrow) return;
    const existing = this.sorted.find(
      (entry) => entry.narrow.key === narrow.key,
    );
    if (existing && existing.maxMessageId >= message.id) return;

    const rest = this.sorted.filter((entry) => entry.narrow.key !== narrow.key);
    const entry = { narrow, maxMessageId: message.id };
    const index = rest.findIndex((other) => other.maxMessageId < message.id);
    rest.splice(index === -1 ? rest.length : index, 0, entry);
    this.sorted = rest;
  }
}
