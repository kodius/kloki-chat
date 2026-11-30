/**
 * Builders of example server data, for tests. Every field has a boring default;
 * a test passes only what it is about.
 */
import type {
  DisplayRecipientUser,
  InitialSnapshot,
  Message,
  Subscription,
  UnreadMessagesSnapshot,
  ZulipStream,
  ZulipUser,
} from "../zulip/types.ts";

export const user = (overrides: Partial<ZulipUser> = {}): ZulipUser => ({
  user_id: 1,
  full_name: "A User",
  email: "user@example.com",
  avatar_url: null,
  is_bot: false,
  is_active: true,
  ...overrides,
});

export const selfUser = user({
  user_id: 7,
  full_name: "Dino",
  email: "dino@kodius.com",
});
export const otherUser = user({
  user_id: 11,
  full_name: "Ana",
  email: "ana@kodius.com",
});
export const thirdUser = user({
  user_id: 12,
  full_name: "Ivo",
  email: "ivo@kodius.com",
});

export const unreadMsgs = (
  overrides: Partial<UnreadMessagesSnapshot> = {},
): UnreadMessagesSnapshot => ({
  streams: [],
  pms: [],
  huddles: [],
  mentions: [],
  old_unreads_missing: false,
  ...overrides,
});

let lastStreamId = 100;

export const stream = (overrides: Partial<ZulipStream> = {}): ZulipStream => {
  const stream_id = overrides.stream_id ?? ++lastStreamId;
  return {
    stream_id,
    name: `channel ${stream_id}`,
    description: "",
    invite_only: false,
    is_web_public: false,
    is_archived: false,
    ...overrides,
  };
};

export const subscription = (
  overrides: Partial<Subscription> = {},
): Subscription => ({
  ...stream(overrides),
  color: "#76ce90",
  is_muted: false,
  pin_to_top: false,
  ...overrides,
});

export const snapshot = (
  overrides: Partial<InitialSnapshot> = {},
): InitialSnapshot => ({
  queue_id: "queue-1",
  last_event_id: -1,
  zulip_version: "11.0",
  zulip_feature_level: 400,
  realm_name: "Kodius",
  realm_icon_url: "/icon.png",
  user_id: selfUser.user_id,
  full_name: selfUser.full_name,
  email: selfUser.email,
  event_queue_longpoll_timeout_seconds: 90,
  realm_users: [selfUser, otherUser, thirdUser],
  realm_non_active_users: [],
  cross_realm_bots: [],
  recent_private_conversations: [],
  subscriptions: [],
  unsubscribed: [],
  never_subscribed: [],
  unread_msgs: unreadMsgs(),
  user_topics: [],
  realm_mandatory_topics: false,
  realm_empty_topic_display_name: "general chat",
  ...overrides,
});

const recipient = (u: ZulipUser): DisplayRecipientUser => ({
  id: u.user_id,
  email: u.email,
  full_name: u.full_name,
});

let lastMessageId = 1000;

/** A DM from `from` to `to` (the self user and others), with a fresh, increasing id. */
export const dmMessage = (
  from: ZulipUser,
  to: ZulipUser[],
  overrides: Partial<Message> = {},
): Message => ({
  id: ++lastMessageId,
  sender_id: from.user_id,
  sender_full_name: from.full_name,
  sender_email: from.email,
  avatar_url: null,
  content: "<p>Hello</p>",
  timestamp: 1_764_230_400,
  type: "private",
  display_recipient: [
    ...new Map([from, ...to].map((u) => [u.user_id, recipient(u)])).values(),
  ],
  subject: "",
  flags: [],
  ...overrides,
});

/** A message from `from` in a channel's topic, with a fresh, increasing id. */
export const streamMessage = (
  from: ZulipUser,
  channel: Pick<ZulipStream, "stream_id" | "name">,
  topic: string,
  overrides: Partial<Message> = {},
): Message => ({
  id: ++lastMessageId,
  sender_id: from.user_id,
  sender_full_name: from.full_name,
  sender_email: from.email,
  avatar_url: null,
  content: "<p>Hello</p>",
  timestamp: 1_764_230_400,
  type: "stream",
  display_recipient: channel.name,
  stream_id: channel.stream_id,
  subject: topic,
  flags: [],
  ...overrides,
});
