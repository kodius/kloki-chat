import type { ZulipApi } from "../api-client.ts";
import { ApiError } from "../api-error.ts";
import type { Message } from "../types.ts";

export type ApiNarrow = { operator: string; operand: unknown }[];

/** https://zulip.com/api/get-messages */
export const getMessages = async (
  api: ZulipApi,
  args: {
    narrow: ApiNarrow;
    anchor: "newest" | "oldest" | "first_unread" | number;
    includeAnchor: boolean;
    numBefore: number;
    numAfter: number;
  },
): Promise<{
  messages: Message[];
  anchor: number;
  foundOldest: boolean;
  foundNewest: boolean;
}> => {
  const json = await api.request("getMessages", (init) =>
    api.client.GET("/messages", {
      ...init,
      params: {
        query: {
          // A JSON list, which the generated type spells as a string.
          narrow: args.narrow as unknown as string,
          anchor: String(args.anchor),
          include_anchor: args.includeAnchor,
          num_before: args.numBefore,
          num_after: args.numAfter,
          apply_markdown: true,
          client_gravatar: false,
          allow_empty_topic_name: true,
        },
      },
    }),
  );
  const { messages, anchor, found_oldest, found_newest } = json;
  if (
    !Array.isArray(messages) ||
    typeof anchor !== "number" ||
    typeof found_oldest !== "boolean" ||
    typeof found_newest !== "boolean"
  ) {
    throw new ApiError({
      kind: "malformed",
      routeName: "getMessages",
      httpStatus: 200,
      message: "missing `messages`, `anchor`, `found_oldest` or `found_newest`",
    });
  }
  return {
    messages: messages as Message[],
    anchor,
    foundOldest: found_oldest,
    foundNewest: found_newest,
  };
};

/**
 * https://zulip.com/api/send-message, to a DM conversation.
 *
 * `queueId` and `localId` make the message's event carry `local_message_id`,
 * which is how the app swaps its local copy for the real one.
 */
export const sendDirectMessage = async (
  api: ZulipApi,
  args: { to: number[]; content: string; queueId: string; localId: string },
): Promise<void> => {
  await api.request("sendMessage", (init) =>
    api.client.POST("/messages", {
      ...init,
      body: {
        type: "direct",
        to: args.to,
        content: args.content,
        queue_id: args.queueId,
        local_id: args.localId,
        read_by_sender: true,
      },
    }),
  );
};

/** https://zulip.com/api/send-message, to a topic of a channel. */
export const sendChannelMessage = async (
  api: ZulipApi,
  args: {
    channelId: number;
    topic: string;
    content: string;
    queueId: string;
    localId: string;
  },
): Promise<void> => {
  await api.request("sendMessage", (init) =>
    api.client.POST("/messages", {
      ...init,
      body: {
        type: "stream",
        to: args.channelId,
        topic: args.topic,
        content: args.content,
        queue_id: args.queueId,
        local_id: args.localId,
        read_by_sender: true,
      },
    }),
  );
};

/** https://zulip.com/api/update-message-flags, adding `read`. */
export const markMessagesRead = async (
  api: ZulipApi,
  messageIds: number[],
): Promise<void> => {
  await api.request("updateMessageFlags", (init) =>
    api.client.POST("/messages/flags", {
      ...init,
      body: { messages: messageIds, op: "add", flag: "read" },
    }),
  );
};

/**
 * https://zulip.com/api/update-message-flags-for-narrow, adding `read` to a
 * batch of the narrow's messages after the anchor.
 */
export const markNarrowBatchRead = async (
  api: ZulipApi,
  args: {
    narrow: ApiNarrow;
    anchor: "oldest" | number;
    numAfter: number;
  },
): Promise<{
  updatedCount: number;
  /** Null when the batch held no message. */
  lastProcessedId: number | null;
  foundNewest: boolean;
}> => {
  const json = await api.request("updateMessageFlagsForNarrow", (init) =>
    api.client.POST("/messages/flags/narrow", {
      ...init,
      body: {
        narrow: args.narrow as { operator: string; operand: string }[],
        anchor: String(args.anchor),
        include_anchor: false,
        num_before: 0,
        num_after: args.numAfter,
        op: "add",
        flag: "read",
      },
    }),
  );
  const { updated_count, last_processed_id, found_newest } = json;
  if (typeof updated_count !== "number" || typeof found_newest !== "boolean") {
    throw new ApiError({
      kind: "malformed",
      routeName: "updateMessageFlagsForNarrow",
      httpStatus: 200,
      message: "missing `updated_count` or `found_newest`",
    });
  }
  return {
    updatedCount: updated_count,
    lastProcessedId:
      typeof last_processed_id === "number" ? last_processed_id : null,
    foundNewest: found_newest,
  };
};

/**
 * https://zulip.com/api/get-message, for the Markdown the message was
 * written in: what an edit starts from, and what a quote quotes.
 */
export const getRawMessageContent = async (
  api: ZulipApi,
  messageId: number,
): Promise<string> => {
  const json = await api.request("getMessage", (init) =>
    api.client.GET("/messages/{message_id}", {
      ...init,
      params: {
        path: { message_id: messageId },
        query: { apply_markdown: false, allow_empty_topic_name: true },
      },
    }),
  );
  const message = json.message as { content?: unknown } | undefined;
  if (typeof message?.content !== "string") {
    throw new ApiError({
      kind: "malformed",
      routeName: "getMessage",
      httpStatus: 200,
      message: "response field `message.content` is not a string",
    });
  }
  return message.content;
};

/** https://zulip.com/api/update-message, changing what it says. */
export const editMessageContent = async (
  api: ZulipApi,
  args: { messageId: number; content: string },
): Promise<void> => {
  await api.request("updateMessage", (init) =>
    api.client.PATCH("/messages/{message_id}", {
      ...init,
      params: { path: { message_id: args.messageId } },
      body: { content: args.content },
    }),
  );
};

/** https://zulip.com/api/set-typing-status */
export const setTypingStatus = async (
  api: ZulipApi,
  args: { op: "start" | "stop" } & (
    { to: number[] } | { channelId: number; topic: string }
  ),
): Promise<void> => {
  await api.request("setTypingStatus", (init) =>
    api.client.POST("/typing", {
      ...init,
      body:
        "to" in args
          ? { op: args.op, type: "direct", to: args.to }
          : {
              op: args.op,
              type: "stream",
              stream_id: args.channelId,
              topic: args.topic,
            },
    }),
  );
};
