import type { ZulipApi } from "../api-client.ts";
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
