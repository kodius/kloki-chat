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

/**
 * The names of the Unicode emoji, by code: the file at the register's
 * `server_emoji_data_url`. A static file, public, that changes with the
 * server's version (its URL has a hash in it).
 */
export const fetchEmojiData = async (
  url: string,
): Promise<Record<string, string[]>> => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`emoji data: ${response.status}`);
  const json: unknown = await response.json();
  const codeToNames = (json as { code_to_names?: unknown }).code_to_names;
  if (typeof codeToNames !== "object" || codeToNames === null) {
    throw new Error("emoji data: no `code_to_names`");
  }
  return codeToNames as Record<string, string[]>;
};
