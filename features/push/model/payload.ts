import {
  dmNarrow,
  topicNarrow,
  type SendableNarrow,
} from "../../messages/helpers/narrow.ts";

/** A push for a new message: who it is for, where it is, what it says. */
export type MessagePush = {
  kind: "message";
  realmUrl: string;
  /** The account's user: the one the push was sent to. */
  userId: number;
  messageId: number;
  senderId: number;
  senderFullName: string;
  senderAvatarUrl: string | null;
  narrow: SendableNarrow;
  /** The channel's name, for a channel message, when the server sent it. */
  channelName: string | null;
  /** Plain text, shortened by the server. */
  content: string;
  /** Milliseconds since the epoch; null when the push doesn't say. */
  time: number | null;
};

/** Messages were read elsewhere: their notifications should go. */
export type RemovePush = {
  kind: "remove";
  realmUrl: string;
  userId: number;
  messageIds: number[];
};

export type PushPayload = MessagePush | RemovePush;

const int = (value: unknown): number | null => {
  const number =
    typeof value === "string" && value !== "" ? Number(value) : value;
  return typeof number === "number" && Number.isInteger(number) ? number : null;
};

const intList = (value: unknown): number[] | null => {
  const parts =
    typeof value === "string"
      ? value.split(",")
      : Array.isArray(value)
        ? value
        : null;
  if (!parts) return null;
  const numbers = parts.map(int);
  return numbers.every((number) => number !== null)
    ? (numbers as number[])
    : null;
};

/**
 * What a push from the chat server says. On Android the data arrives flat,
 * every value a string; on iOS it is the object under `zulip` in the
 * notification, with numbers as numbers. Both are read here. Null for
 * anything else: a push this app doesn't know is dropped, not guessed at.
 */
export const parsePushData = (
  raw: Record<string, unknown> | undefined | null,
): PushPayload | null => {
  if (!raw) return null;
  const data =
    typeof raw.zulip === "object" && raw.zulip !== null
      ? (raw.zulip as Record<string, unknown>)
      : typeof raw.zulip === "string"
        ? parseJson(raw.zulip)
        : raw;
  if (!data) return null;

  // `realm_uri` is the older name of `realm_url`.
  const realmUrl = data.realm_url ?? data.realm_uri;
  const userId = int(data.user_id);
  if (typeof realmUrl !== "string" || userId === null) return null;

  // iOS pushes for a message carry no `event`: only "remove" is named.
  const event = data.event ?? data.type ?? "message";
  if (event === "remove") {
    const messageIds = intList(data.zulip_message_ids ?? data.message_ids);
    return messageIds && { kind: "remove", realmUrl, userId, messageIds };
  }
  if (event !== "message") return null;

  const messageId =
    int(data.zulip_message_id) ??
    int(data.message_id) ??
    intList(data.message_ids)?.[0] ??
    null;
  const senderId = int(data.sender_id);
  if (messageId === null || senderId === null) return null;

  let narrow: SendableNarrow;
  const channelId = int(data.stream_id);
  if (channelId !== null) {
    if (typeof data.topic !== "string") return null;
    narrow = topicNarrow(channelId, data.topic);
  } else {
    // A group conversation names everyone; a 1:1 is the sender and the user.
    const everyone =
      data.pm_users !== undefined ? intList(data.pm_users) : [senderId, userId];
    if (!everyone) return null;
    narrow = dmNarrow(everyone, userId);
  }

  const seconds = int(data.time);
  return {
    kind: "message",
    realmUrl,
    userId,
    messageId,
    senderId,
    senderFullName:
      typeof data.sender_full_name === "string" ? data.sender_full_name : "",
    senderAvatarUrl:
      typeof data.sender_avatar_url === "string"
        ? data.sender_avatar_url
        : null,
    narrow,
    channelName: typeof data.stream === "string" ? data.stream : null,
    content: typeof data.content === "string" ? data.content : "",
    time: seconds === null ? null : seconds * 1000,
  };
};

const parseJson = (text: string): Record<string, unknown> | null => {
  try {
    const json: unknown = JSON.parse(text);
    return typeof json === "object" && json !== null
      ? (json as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
};

/** Realm URLs compared as origins: a trailing slash or a path isn't a difference. */
const sameRealm = (a: string, b: string): boolean => {
  try {
    return new URL(a).origin === new URL(b).origin;
  } catch {
    return a === b;
  }
};

/** The signed-in account a push is for; null when it isn't on this device. */
export const accountForPush = <
  T extends { id: number; realmUrl: string; userId: number },
>(
  push: Pick<PushPayload, "realmUrl" | "userId">,
  accounts: readonly T[],
): T | null =>
  accounts.find(
    (account) =>
      account.userId === push.userId &&
      sameRealm(account.realmUrl, push.realmUrl),
  ) ?? null;

/**
 * What groups a conversation's notifications into one, and names it so
 * that a later "remove" can find it: the account and the conversation.
 */
export const conversationTag = (push: MessagePush): string =>
  `${push.realmUrl}|${push.userId}|${push.narrow.key}`;

/** The title of a conversation's notification. */
export const conversationTitle = (push: MessagePush): string =>
  push.narrow.kind === "topic"
    ? `#${push.channelName ?? push.narrow.channelId} > ${push.narrow.topic}`
    : push.senderFullName;
