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
