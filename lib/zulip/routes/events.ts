import type { ZulipApi } from "../api-client.ts";
import { ApiError } from "../api-error.ts";
import { checkFields } from "../check.ts";
import { jsonParam } from "../encode-params.ts";
import type { InitialSnapshot, ZulipEvent } from "../types.ts";

/**
 * https://zulip.com/api/register-queue
 *
 * Asks for all events and all data. The capabilities are fixed, because the
 * rest of the app is written against exactly this shape of the data.
 */
export const registerQueue = async (
  api: ZulipApi,
): Promise<InitialSnapshot> => {
  const json = await api.request("registerQueue", (init) =>
    api.client.POST("/register", {
      ...init,
      body: {
        // Lets the queue outlive a phone asleep in a pocket.
        idle_queue_timeout: jsonParam("mobile"),
        apply_markdown: true,
        client_gravatar: false,
        slim_presence: true,
        // The spec types this as an empty object; it documents the keys only
        // in prose.
        client_capabilities: {
          notification_settings_null: true,
          bulk_message_deletion: true,
          user_avatar_url_field_optional: true,
          stream_typing_notifications: true,
          user_settings_object: true,
          include_deactivated_groups: true,
          empty_topic_name: true,
          individual_emoji_changes: true,
        } as unknown as Record<string, never>,
      },
    }),
  );
  return checkFields<InitialSnapshot>("registerQueue", json, {
    queue_id: "string",
    last_event_id: "number",
    zulip_version: "string",
    zulip_feature_level: "number",
    realm_name: "string",
    realm_icon_url: "string",
    user_id: "number",
    full_name: "string",
    email: "string",
    event_queue_longpoll_timeout_seconds: "number",
    realm_users: "array",
    realm_non_active_users: "array",
    cross_realm_bots: "array",
    recent_private_conversations: "array",
    subscriptions: "array",
    unsubscribed: "array",
    never_subscribed: "array",
    unread_msgs: "object",
    user_topics: "array",
    realm_mandatory_topics: "boolean",
  });
};

/**
 * https://zulip.com/api/get-events
 *
 * A long poll: the server answers when there is an event, or with a heartbeat
 * after about a minute. Pass `timeoutMs` so a connection that died quietly is
 * given up on.
 */
export const getEvents = async (
  api: ZulipApi,
  args: {
    queueId: string;
    lastEventId: number;
    dontBlock?: boolean;
    timeoutMs?: number;
    signal?: AbortSignal;
  },
): Promise<ZulipEvent[]> => {
  const json = await api.request(
    "getEvents",
    (init) =>
      api.client.GET("/events", {
        ...init,
        params: {
          query: {
            queue_id: args.queueId,
            last_event_id: args.lastEventId,
            dont_block: args.dontBlock,
          },
        },
      }),
    { timeoutMs: args.timeoutMs, signal: args.signal },
  );
  const events = json.events;
  const valid =
    Array.isArray(events) &&
    events.every(
      (event) =>
        typeof event === "object" &&
        event !== null &&
        typeof event.id === "number" &&
        typeof event.type === "string",
    );
  if (!valid) {
    throw new ApiError({
      kind: "malformed",
      routeName: "getEvents",
      httpStatus: 200,
      message: "`events` is not a list of events with an id and a type",
    });
  }
  return events as ZulipEvent[];
};
