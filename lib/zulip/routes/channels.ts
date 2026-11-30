import type { ZulipApi } from "../api-client.ts";
import { ApiError } from "../api-error.ts";
import type { ChannelTopic } from "../types.ts";

/** https://zulip.com/api/get-stream-topics */
export const getStreamTopics = async (
  api: ZulipApi,
  channelId: number,
): Promise<ChannelTopic[]> => {
  const json = await api.request("getStreamTopics", (init) =>
    api.client.GET("/users/me/{stream_id}/topics", {
      ...init,
      params: {
        path: { stream_id: channelId },
        query: { allow_empty_topic_name: true },
      },
    }),
  );
  const topics = json.topics;
  const valid =
    Array.isArray(topics) &&
    topics.every(
      (topic) =>
        typeof topic.name === "string" && typeof topic.max_id === "number",
    );
  if (!valid) {
    throw new ApiError({
      kind: "malformed",
      routeName: "getStreamTopics",
      httpStatus: 200,
      message: "`topics` is not a list of topics with a name and a max_id",
    });
  }
  return topics as ChannelTopic[];
};

/**
 * https://zulip.com/api/subscribe, the self user to one existing channel.
 * The change itself arrives as a `subscription` event.
 */
export const subscribe = async (api: ZulipApi, name: string): Promise<void> => {
  await api.request("subscribe", (init) =>
    api.client.POST("/users/me/subscriptions", {
      ...init,
      body: { subscriptions: [{ name }] },
    }),
  );
};

/** https://zulip.com/api/unsubscribe, the self user from one channel. */
export const unsubscribe = async (
  api: ZulipApi,
  name: string,
): Promise<void> => {
  await api.request("unsubscribe", (init) =>
    api.client.DELETE("/users/me/subscriptions", {
      ...init,
      body: { subscriptions: [name] },
    }),
  );
};
