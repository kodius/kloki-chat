import type { ZulipApi } from "../api-client.ts";
import { ApiError } from "../api-error.ts";
import type { Reaction } from "../types.ts";
import type { ApiNarrow } from "./messages.ts";

type Emoji = Pick<Reaction, "emoji_name" | "emoji_code" | "reaction_type">;

/** https://zulip.com/api/add-reaction */
export const addReaction = async (
  api: ZulipApi,
  messageId: number,
  emoji: Emoji,
): Promise<void> => {
  await api.request("addReaction", (init) =>
    api.client.POST("/messages/{message_id}/reactions", {
      ...init,
      params: { path: { message_id: messageId } },
      body: emoji,
    }),
  );
};

/** https://zulip.com/api/remove-reaction */
export const removeReaction = async (
  api: ZulipApi,
  messageId: number,
  emoji: Emoji,
): Promise<void> => {
  await api.request("removeReaction", (init) =>
    api.client.DELETE("/messages/{message_id}/reactions", {
      ...init,
      params: { path: { message_id: messageId } },
      body: emoji,
    }),
  );
};

/** https://zulip.com/api/update-message-flags, for one flag on some messages. */
export const updateMessageFlags = async (
  api: ZulipApi,
  args: { messageIds: number[]; op: "add" | "remove"; flag: string },
): Promise<void> => {
  await api.request("updateMessageFlags", (init) =>
    api.client.POST("/messages/flags", {
      ...init,
      body: { messages: args.messageIds, op: args.op, flag: args.flag },
    }),
  );
};

/**
 * https://zulip.com/api/update-message-flags-for-narrow, marking as unread
 * the message and everything after it in the narrow.
 */
export const markUnreadFromMessage = async (
  api: ZulipApi,
  args: { narrow: ApiNarrow; messageId: number },
): Promise<void> => {
  let anchor = args.messageId;
  let includeAnchor = true;
  for (;;) {
    const json = await api.request("updateMessageFlagsForNarrow", (init) =>
      api.client.POST("/messages/flags/narrow", {
        ...init,
        body: {
          narrow: args.narrow as { operator: string; operand: string }[],
          anchor: String(anchor),
          include_anchor: includeAnchor,
          num_before: 0,
          num_after: 1000,
          op: "remove",
          flag: "read",
        },
      }),
    );
    if (json.found_newest === true) return;
    if (typeof json.last_processed_id !== "number") return;
    anchor = json.last_processed_id;
    includeAnchor = false;
  }
};

/**
 * https://zulip.com/api/update-message, moving a whole topic: giving it
 * another name. `messageId` is any message in it.
 */
export const renameTopic = async (
  api: ZulipApi,
  args: { messageId: number; topic: string },
): Promise<void> => {
  await api.request("updateMessage", (init) =>
    api.client.PATCH("/messages/{message_id}", {
      ...init,
      params: { path: { message_id: args.messageId } },
      body: {
        topic: args.topic,
        propagate_mode: "change_all",
        send_notification_to_old_thread: false,
        send_notification_to_new_thread: true,
      },
    }),
  );
};

/** https://zulip.com/api/update-user-topic */
export const updateUserTopic = async (
  api: ZulipApi,
  args: { channelId: number; topic: string; visibilityPolicy: 0 | 1 | 2 | 3 },
): Promise<void> => {
  await api.request("updateUserTopic", (init) =>
    api.client.POST("/user_topics", {
      ...init,
      body: {
        stream_id: args.channelId,
        topic: args.topic,
        visibility_policy: args.visibilityPolicy,
      },
    }),
  );
};

/** https://zulip.com/api/update-subscription-settings, for `is_muted`. */
export const setChannelMuted = async (
  api: ZulipApi,
  args: { channelId: number; muted: boolean },
): Promise<void> => {
  await api.request("updateSubscriptionSettings", (init) =>
    api.client.POST("/users/me/subscriptions/properties", {
      ...init,
      body: {
        subscription_data: [
          {
            stream_id: args.channelId,
            property: "is_muted",
            value: args.muted,
          },
        ],
      },
    }),
  );
};

/** https://zulip.com/api/get-read-receipts: who has read the message. */
export const getReadReceipts = async (
  api: ZulipApi,
  messageId: number,
): Promise<number[]> => {
  const json = await api.request("getReadReceipts", (init) =>
    api.client.GET("/messages/{message_id}/read_receipts", {
      ...init,
      params: { path: { message_id: messageId } },
    }),
  );
  if (!Array.isArray(json.user_ids)) {
    throw new ApiError({
      kind: "malformed",
      routeName: "getReadReceipts",
      httpStatus: 200,
      message: "response field `user_ids` is not an array",
    });
  }
  return json.user_ids as number[];
};

/** https://zulip.com/api/report-message */
export const reportMessage = async (
  api: ZulipApi,
  args: { messageId: number; reportType: string; description: string },
): Promise<void> => {
  await api.request("reportMessage", (init) =>
    api.client.POST("/messages/{message_id}/report", {
      ...init,
      params: { path: { message_id: args.messageId } },
      body: {
        report_type: args.reportType,
        ...(args.description ? { description: args.description } : {}),
      },
    }),
  );
};

/**
 * Adds a submessage to a widget message (a vote in a poll, a new option).
 * The endpoint isn't in the server's API documentation; it is what the web
 * app and the other mobile apps use.
 */
export const sendSubmessage = async (
  api: ZulipApi,
  args: { messageId: number; content: string },
): Promise<void> => {
  await api.request("sendSubmessage", (init) =>
    (
      api.client.POST as unknown as (
        path: string,
        options: unknown,
      ) => ReturnType<typeof api.client.POST>
    )("/submessage", {
      ...init,
      body: {
        message_id: args.messageId,
        msg_type: "widget",
        content: args.content,
      },
    }),
  );
};
