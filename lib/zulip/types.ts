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
};

/** https://zulip.com/api/get-users, one user. */
export type ZulipUser = {
  user_id: number;
  full_name: string;
  email: string;
  /** Absent in a big realm; then `/avatar/{user_id}` has it. */
  avatar_url?: string | null;
  is_bot: boolean;
  is_active?: boolean;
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
