import type { Message } from "../../../lib/zulip/types.ts";

/**
 * A DM conversation: everyone in it, the self user included, sorted.
 *
 * Narrows are compared by `key`, never by identity.
 */
export type DmNarrow = {
  kind: "dm";
  allRecipientIds: number[];
  key: string;
};

/** Everything in one channel, all topics together. */
export type ChannelNarrow = {
  kind: "channel";
  channelId: number;
  key: string;
};

/** One topic of a channel. Names that differ only by case are one topic. */
export type TopicNarrow = {
  kind: "topic";
  channelId: number;
  /** As the server spells it; empty for the realm's "general chat" topic. */
  topic: string;
  key: string;
};

export type Narrow = DmNarrow | ChannelNarrow | TopicNarrow;

/** A narrow a message can be sent to: one conversation. */
export type SendableNarrow = DmNarrow | TopicNarrow;

export const dmNarrow = (
  userIds: Iterable<number>,
  selfUserId: number,
): DmNarrow => {
  const allRecipientIds = [...new Set([...userIds, selfUserId])].sort(
    (a, b) => a - b,
  );
  return {
    kind: "dm",
    allRecipientIds,
    key: `dm:${allRecipientIds.join(",")}`,
  };
};

export const channelNarrow = (channelId: number): ChannelNarrow => ({
  kind: "channel",
  channelId,
  key: `channel:${channelId}`,
});

/** The form of a topic name that names the topic: the server ignores case. */
export const topicKey = (topic: string): string => topic.toLowerCase();

export const topicNarrow = (channelId: number, topic: string): TopicNarrow => ({
  kind: "topic",
  channelId,
  topic,
  key: `topic:${channelId}:${topicKey(topic)}`,
});

/** The other participants; empty for a DM with oneself. */
export const otherRecipientIds = (
  narrow: DmNarrow,
  selfUserId: number,
): number[] => narrow.allRecipientIds.filter((id) => id !== selfUserId);

type Addressed = Pick<
  Message,
  "type" | "display_recipient" | "stream_id" | "subject"
>;

/** The DM conversation a message is in; null for a channel message. */
export const dmNarrowOfMessage = (
  message: Pick<Message, "type" | "display_recipient">,
  selfUserId: number,
): DmNarrow | null => {
  if (
    message.type !== "private" ||
    typeof message.display_recipient === "string"
  ) {
    return null;
  }
  return dmNarrow(
    message.display_recipient.map((user) => user.id),
    selfUserId,
  );
};

/** The conversation a message is in; null when it can't be told. */
export const narrowOfMessage = (
  message: Addressed,
  selfUserId: number,
): SendableNarrow | null => {
  if (message.type === "stream") {
    if (typeof message.stream_id !== "number") return null;
    return topicNarrow(message.stream_id, message.subject);
  }
  return dmNarrowOfMessage(message, selfUserId);
};

/** Whether everything in `inner` is in `narrow` too. */
export const narrowContains = (narrow: Narrow, inner: SendableNarrow) =>
  narrow.kind === "channel"
    ? inner.kind === "topic" && inner.channelId === narrow.channelId
    : narrow.key === inner.key;

export const narrowContainsMessage = (
  narrow: Narrow,
  message: Addressed,
  selfUserId: number,
): boolean => {
  const own = narrowOfMessage(message, selfUserId);
  return own !== null && narrowContains(narrow, own);
};

/** https://zulip.com/api/construct-narrow */
export const apiNarrow = (
  narrow: Narrow,
): { operator: string; operand: unknown }[] => {
  switch (narrow.kind) {
    case "dm":
      return [{ operator: "dm", operand: narrow.allRecipientIds }];
    case "channel":
      return [{ operator: "channel", operand: narrow.channelId }];
    case "topic":
      return [
        { operator: "channel", operand: narrow.channelId },
        { operator: "topic", operand: narrow.topic },
      ];
  }
};

/** For a route parameter: the recipients, comma-separated. */
export const narrowToParam = (narrow: DmNarrow): string =>
  narrow.allRecipientIds.join(",");

export const narrowFromParam = (
  param: string,
  selfUserId: number,
): DmNarrow | null => {
  const ids = param.split(",").map(Number);
  if (ids.length === 0 || ids.some((id) => !Number.isInteger(id) || id <= 0)) {
    return null;
  }
  return dmNarrow(ids, selfUserId);
};

/** The route of a narrow's message list, under its account. */
export const narrowPath = (
  accountId: number,
  narrow: Narrow,
):
  | `/account/${number}/dm/${string}`
  | `/account/${number}/channel/${number}`
  | `/account/${number}/channel/${number}?topic=${string}` => {
  const base = `/account/${accountId}` as const;
  switch (narrow.kind) {
    case "dm":
      return `${base}/dm/${narrowToParam(narrow)}`;
    case "channel":
      return `${base}/channel/${narrow.channelId}`;
    case "topic":
      return `${base}/channel/${narrow.channelId}?topic=${encodeURIComponent(narrow.topic)}`;
  }
};
