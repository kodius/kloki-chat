import type { ZulipApi } from "../api-client.ts";
import { ApiError } from "../api-error.ts";

/**
 * https://zulip.com/api/get-file-temporary-url
 *
 * A URL for an uploaded file that works without the account, for about a
 * minute: what to hand to a browser. Returned relative to the realm.
 *
 * `filename` is the rest of the file's path as its URL has it: with its
 * slash, and percent-encoded already.
 */
export const getFileTemporaryUrl = async (
  api: ZulipApi,
  args: { realmId: number; filename: string },
): Promise<string> => {
  const json = await api.request("getFileTemporaryUrl", (init) =>
    api.client.GET("/user_uploads/{realm_id_str}/{filename}", {
      ...init,
      params: {
        path: { realm_id_str: args.realmId, filename: args.filename },
      },
      // The default would encode the slash, and the percent signs again.
      pathSerializer: (pathname) =>
        pathname
          .replace("{realm_id_str}", String(args.realmId))
          .replace("{filename}", args.filename),
    }),
  );
  if (typeof json.url !== "string") {
    throw new ApiError({
      kind: "malformed",
      routeName: "getFileTemporaryUrl",
      httpStatus: 200,
      message: "response field `url` is not a string",
    });
  }
  return json.url;
};
