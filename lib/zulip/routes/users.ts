import type { ZulipApi } from "../api-client.ts";
import { ApiError } from "../api-error.ts";

/**
 * https://zulip.com/api/update-presence
 *
 * Says this user is active, and gets back when everyone was last seen.
 */
export const updatePresence = async (
  api: ZulipApi,
  args: { newUserInput: boolean },
): Promise<
  Record<string, { active_timestamp: number; idle_timestamp: number }>
> => {
  const json = await api.request("updatePresence", (init) =>
    api.client.POST("/users/me/presence", {
      ...init,
      body: {
        status: "active",
        new_user_input: args.newUserInput,
        ping_only: false,
        slim_presence: true,
        // Everything, each time: the answer replaces what is known.
        last_update_id: -1,
      },
    }),
  );
  const presences = json.presences;
  if (typeof presences !== "object" || presences === null) {
    throw new ApiError({
      kind: "malformed",
      routeName: "updatePresence",
      httpStatus: 200,
      message: "response field `presences` is not an object",
    });
  }
  return presences as Record<
    string,
    { active_timestamp: number; idle_timestamp: number }
  >;
};

/**
 * https://zulip.com/api/update-status
 *
 * Sets the user's own status. An empty text or emoji name clears that part.
 */
export const updateStatus = async (
  api: ZulipApi,
  args: {
    text: string;
    emoji: { name: string; code: string; reactionType: string } | null;
  },
): Promise<void> => {
  await api.request("updateStatus", (init) =>
    api.client.POST("/users/me/status", {
      ...init,
      body: {
        status_text: args.text,
        emoji_name: args.emoji?.name ?? "",
        emoji_code: args.emoji?.code ?? "",
        reaction_type: args.emoji?.reactionType ?? "",
      },
    }),
  );
};

/**
 * https://zulip.com/api/update-settings, for whether others see when this
 * user is around.
 */
export const setPresenceEnabled = async (
  api: ZulipApi,
  enabled: boolean,
): Promise<void> => {
  await api.request("updateSettings", (init) =>
    api.client.PATCH("/settings", {
      ...init,
      body: { presence_enabled: enabled },
    }),
  );
};
