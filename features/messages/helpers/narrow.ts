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

/** Everything the user is in, muted channels and topics left out. */
export type CombinedNarrow = { kind: "combined"; key: "combined" };
/** The messages that mention the user, directly or by wildcard. */
export type MentionsNarrow = { kind: "mentions"; key: "mentions" };
export type StarredNarrow = { kind: "starred"; key: "starred" };

export type Narrow =
  | DmNarrow
  | ChannelNarrow
  | TopicNarrow
  | CombinedNarrow
  | MentionsNarrow
  | StarredNarrow;

export const COMBINED_NARROW: CombinedNarrow = {
  kind: "combined",
  key: "combined",
};
export const MENTIONS_NARROW: MentionsNarrow = {
  kind: "mentions",
  key: "mentions",
};
export const STARRED_NARROW: StarredNarrow = {
  kind: "starred",
  key: "starred",
};

/**
 * Whether the narrow is one conversation, as against a view that interleaves
 * several. Some settings tell the two apart.
 */
export const isConversation = (narrow: Narrow): narrow is SendableNarrow =>
  narrow.kind === "dm" || narrow.kind === "topic";

export const MENTION_FLAGS: ReadonlySet<string> = new Set([
  "mentioned",
  "stream_wildcard_mentioned",
  "topic_wildcard_mentioned",
  // The old name of `stream_wildcard_mentioned`.
  "wildcard_mentioned",
]);

export const hasMentionFlag = (flags: unknown): boolean =>
  Array.isArray(flags) && flags.some((flag) => MENTION_FLAGS.has(flag));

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
type Flagged = Addressed & Pick<Message, "flags">;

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

/**
 * Whether a message sent to `inner` shows in `narrow`. One sent to a
 * conversation shows in the combined feed; whether it will mention anyone or
 * be starred can't be told from where it goes.
 */
export const narrowContains = (
  narrow: Narrow,
  inner: SendableNarrow,
): boolean => {
  switch (narrow.kind) {
    case "combined":
      return true;
    case "mentions":
    case "starred":
      return false;
    case "channel":
      return inner.kind === "topic" && inner.channelId === narrow.channelId;
    default:
      return narrow.key === inner.key;
  }
};

/**
 * Whether the message belongs in the narrow. Muting is not looked at here:
 * that is the list's own filter.
 */
export const narrowContainsMessage = (
  narrow: Narrow,
  message: Flagged,
  selfUserId: number,
): boolean => {
  switch (narrow.kind) {
    case "combined":
      return true;
    case "mentions":
      return hasMentionFlag(message.flags);
    case "starred":
      return message.flags.includes("starred");
    default: {
      const own = narrowOfMessage(message, selfUserId);
      return own !== null && narrowContains(narrow, own);
    }
  }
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
    case "combined":
      return [];
    case "mentions":
      return [{ operator: "is", operand: "mentioned" }];
    case "starred":
      return [{ operator: "is", operand: "starred" }];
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

/**
 * The route of a narrow's message list, under its account; with `near`, to
 * open it at that message.
 */
export const narrowPath = (
  accountId: number,
  narrow: Narrow,
  near: number | null = null,
):
  | `/account/${number}/dm/${string}`
  | `/account/${number}/channel/${number}`
  | `/account/${number}/channel/${number}?${string}`
  | `/account/${number}/feed`
  | `/account/${number}/mentions`
  | `/account/${number}/starred` => {
  const base = `/account/${accountId}` as const;
  const nearQuery = near === null ? "" : (`?near=${near}` as const);
  switch (narrow.kind) {
    case "dm":
      return `${base}/dm/${narrowToParam(narrow)}${nearQuery}`;
    case "channel":
      return `${base}/channel/${narrow.channelId}${nearQuery}`;
    case "topic":
      return `${base}/channel/${narrow.channelId}?topic=${encodeURIComponent(narrow.topic)}${near === null ? "" : `&near=${near}`}`;
    case "combined":
      return `${base}/feed`;
    case "mentions":
      return `${base}/mentions`;
    case "starred":
      return `${base}/starred`;
  }
};

/** A route's `near` parameter: a message id, or nothing usable. */
export const nearFromParam = (param: string | undefined): number | null =>
  param !== undefined && /^\d+$/.test(param) ? Number(param) : null;

/** A narrow as one route parameter, for a screen that is about a narrow. */
export const narrowToRouteParam = (narrow: Narrow): string => {
  switch (narrow.kind) {
    case "dm":
      return `dm:${narrowToParam(narrow)}`;
    case "channel":
      return `channel:${narrow.channelId}`;
    case "topic":
      return `topic:${narrow.channelId}:${narrow.topic}`;
    default:
      return narrow.kind;
  }
};

export const narrowFromRouteParam = (
  param: string | undefined,
  selfUserId: number,
): Narrow | null => {
  if (param === undefined) return null;
  if (param === "combined") return COMBINED_NARROW;
  if (param === "mentions") return MENTIONS_NARROW;
  if (param === "starred") return STARRED_NARROW;
  const colon = param.indexOf(":");
  const kind = param.slice(0, colon);
  const rest = param.slice(colon + 1);
  if (kind === "dm") return narrowFromParam(rest, selfUserId);
  if (kind === "channel") {
    return /^\d+$/.test(rest) ? channelNarrow(Number(rest)) : null;
  }
  if (kind === "topic") {
    // The topic's name may hold colons itself: only the first one divides.
    const match = /^(\d+):([\s\S]*)$/.exec(rest);
    return match ? topicNarrow(Number(match[1]), match[2]) : null;
  }
  return null;
};
