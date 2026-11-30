/**
 * The parts of Zulip's responses this app reads, typed by hand.
 *
 * `zulip-schema.d.ts` is generated from the server's OpenAPI file and types
 * the requests well, but that file marks almost nothing as required, so every
 * response field comes out optional. What the store depends on is declared
 * here instead, and checked where it enters (`lib/zulip/routes/`).
 */

/** https://zulip.com/api/get-server-settings */
export type ServerSettings = {
  realm_url: string;
  realm_name: string;
  realm_icon: string;
  zulip_version: string;
  zulip_feature_level: number;
};

/** https://zulip.com/api/register-queue, only what is used so far. */
export type InitialSnapshot = {
  queue_id: string;
  last_event_id: number;
  zulip_version: string;
  zulip_feature_level: number;
  realm_name: string;
  realm_icon_url: string;
  user_id: number;
  full_name: string;
  email: string;
  event_queue_longpoll_timeout_seconds: number;
  realm_users: ZulipUser[];
  realm_non_active_users: ZulipUser[];
  cross_realm_bots: ZulipUser[];
  recent_private_conversations: RecentDmConversation[];
  subscriptions: Subscription[];
  /** Absent from older servers, where the two lists below cover it. */
  streams?: ZulipStream[];
  unsubscribed: Subscription[];
  never_subscribed: ZulipStream[];
  unread_msgs: UnreadMessagesSnapshot;
  user_topics: UserTopic[];
  realm_mandatory_topics: boolean;
  realm_user_groups?: UserGroup[];
  /** The user's own settings that the server keeps. */
  user_settings?: { presence_enabled?: boolean };
  custom_profile_fields?: CustomProfileField[];
  /** Who was last seen when, by user id. */
  presences?: Record<
    string,
    { active_timestamp: number; idle_timestamp: number }
  >;
  server_presence_ping_interval_seconds?: number;
  server_presence_offline_threshold_seconds?: number;
  /** What users have set as their status, by user id. */
  user_status?: Record<string, Record<string, unknown>>;
  saved_snippets?: SavedSnippet[];
  /** The largest upload the realm takes, in MiB; absent or 0 for none at all. */
  max_file_upload_size_mib?: number;
  /** The realm's own emoji, by id. */
  realm_emoji?: Record<string, RealmEmoji>;
  /** Where the names of the Unicode emoji are to be had. */
  server_emoji_data_url?: string;
  /** How long a "started typing" lasts when not renewed. */
  server_typing_started_expiry_period_milliseconds?: number;
  /** How long without a key before "stopped typing" is sent. */
  server_typing_stopped_wait_period_milliseconds?: number;
  /** How often "started typing" is sent again while typing goes on. */
  server_typing_started_wait_period_milliseconds?: number;
  /** What to call the topic whose name is empty. */
  realm_empty_topic_display_name?: string;
};

/** https://zulip.com/api/get-user-groups, one group. */
export type UserGroup = {
  id: number;
  name: string;
  /** Direct members; a group may also hold other groups. */
  members: number[];
  is_system_group: boolean;
  deactivated?: boolean;
};

/** https://zulip.com/api/get-saved-snippets, one snippet. */
export type SavedSnippet = {
  id: number;
  title: string;
  content: string;
  date_created: number;
};

/** https://zulip.com/api/get-custom-emoji, one emoji. */
export type RealmEmoji = {
  id: string;
  name: string;
  source_url: string;
  deactivated: boolean;
};

/** https://zulip.com/api/get-streams, one channel. */
export type ZulipStream = {
  stream_id: number;
  name: string;
  description: string;
  invite_only: boolean;
  is_web_public?: boolean;
  is_archived?: boolean;
};

/** https://zulip.com/api/get-subscriptions, one of the self user's. */
export type Subscription = ZulipStream & {
  /** `#rrggbb`. */
  color: string;
  is_muted: boolean;
  pin_to_top: boolean;
};

/** The values of `visibility_policy`. */
export const TOPIC_VISIBILITY = {
  none: 0,
  muted: 1,
  unmuted: 2,
  followed: 3,
} as const;

/** One entry of the register's `user_topics`, and the `user_topic` event. */
export type UserTopic = {
  stream_id: number;
  topic_name: string;
  visibility_policy: number;
};

/** The register's `unread_msgs`. */
export type UnreadMessagesSnapshot = {
  streams: { stream_id: number; topic: string; unread_message_ids: number[] }[];
  pms: { other_user_id: number; unread_message_ids: number[] }[];
  /** `user_ids_string`: everyone in it, the self user included, by comma. */
  huddles: { user_ids_string: string; unread_message_ids: number[] }[];
  mentions: number[];
  old_unreads_missing: boolean;
};

/** https://zulip.com/api/get-stream-topics, one topic. */
export type ChannelTopic = { name: string; max_id: number };

/** https://zulip.com/api/get-users, one user. */
export type ZulipUser = {
  user_id: number;
  full_name: string;
  email: string;
  /** Absent in a big realm; then `/avatar/{user_id}` has it. */
  avatar_url?: string | null;
  is_bot: boolean;
  is_active?: boolean;
  /** 100 owner, 200 administrator, 300 moderator, 400 member, 600 guest. */
  role?: number;
  /** An IANA time zone name; empty when the user set none. */
  timezone?: string;
  date_joined?: string;
  /** The user's custom profile fields, by field id. */
  profile_data?: Record<string, { value: string }>;
};

/** One entry of the register's `custom_profile_fields`. */
export type CustomProfileField = {
  id: number;
  /** See `profile-fields.ts` for what the numbers mean. */
  type: number;
  name: string;
  order: number;
  /** JSON, for the kinds of field that need settings. */
  field_data?: string;
};

/** One entry of the register's `recent_private_conversations`. */
export type RecentDmConversation = {
  max_message_id: number;
  /** Everyone in it but the self user; empty for a DM with oneself. */
  user_ids: number[];
};

/** A DM's participant, as a message carries it. */
export type DisplayRecipientUser = {
  id: number;
  email: string;
  full_name: string;
};

/** https://zulip.com/api/get-messages, one message. */
export type Message = {
  id: number;
  sender_id: number;
  sender_full_name: string;
  sender_email: string;
  avatar_url?: string | null;
  /** Rendered HTML. */
  content: string;
  /** Seconds since the epoch. */
  timestamp: number;
  type: "private" | "stream";
  /** The participants for a DM; the channel's name for a channel message. */
  display_recipient: DisplayRecipientUser[] | string;
  stream_id?: number;
  subject: string;
  flags: string[];
  /** Seconds since the epoch; present once the content was edited. */
  last_edit_timestamp?: number;
  reactions?: readonly Reaction[];
  /** What makes the message a widget (a poll), and what was done to it. */
  submessages?: readonly Submessage[];
};

/** One user's reaction with one emoji. */
export type Reaction = {
  emoji_name: string;
  /** A Unicode emoji's code points, a realm emoji's id, or `zulip`. */
  emoji_code: string;
  reaction_type: "unicode_emoji" | "realm_emoji" | "zulip_extra_emoji";
  user_id: number;
};

/** https://zulip.com/api/get-messages#response, `submessages`. */
export type Submessage = {
  id: number;
  message_id: number;
  sender_id: number;
  msg_type: string;
  /** JSON, as a string. */
  content: string;
};

/**
 * https://zulip.com/api/get-events
 *
 * Only `id` and `type` are relied on here; each handler narrows the rest of
 * the event it knows. An event of an unknown type is skipped, not an error:
 * servers add new ones.
 */
export type ZulipEvent = {
  id: number;
  type: string;
  op?: string;
  [field: string]: unknown;
};
