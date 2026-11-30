import type { ZulipApi } from "../api-client.ts";
import { ApiError } from "../api-error.ts";
import { checkFields } from "../check.ts";
import type { ServerSettings } from "../types.ts";

/** https://zulip.com/api/get-server-settings */
export const getServerSettings = async (
  api: ZulipApi,
): Promise<ServerSettings> => {
  const json = await api.request("getServerSettings", (init) =>
    api.client.GET("/server_settings", init),
  );
  return checkFields<ServerSettings>("getServerSettings", json, {
    realm_url: "string",
    realm_name: "string",
    realm_icon: "string",
    zulip_version: "string",
    zulip_feature_level: "number",
  });
};

/**
 * https://zulip.com/api/fetch-api-key
 *
 * Signs in with an e-mail and a password: for guests, who aren't in Kloki
 * and so can't sign in through it.
 */
export const fetchApiKey = async (
  api: ZulipApi,
  args: { username: string; password: string },
): Promise<{ apiKey: string; email: string; userId: number }> => {
  const json = await api.request("fetchApiKey", (init) =>
    api.client.POST("/fetch_api_key", { ...init, body: args }),
  );
  const { api_key, email, user_id } = json;
  if (
    typeof api_key !== "string" ||
    typeof email !== "string" ||
    typeof user_id !== "number"
  ) {
    throw new ApiError({
      kind: "malformed",
      routeName: "fetchApiKey",
      httpStatus: 200,
      message: "missing `api_key`, `email` or `user_id`",
    });
  }
  return { apiKey: api_key, email, userId: user_id };
};
