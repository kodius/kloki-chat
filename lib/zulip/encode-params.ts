const JSON_PARAM = Symbol("jsonParam");

type JsonParam = { [JSON_PARAM]: string };

/**
 * Marks a string that the server reads as JSON, so it goes quoted.
 *
 * Needed for the few parameters that are a union with a string in it, like
 * `idle_queue_timeout` (`Json[int | "mobile"]` on the server).
 */
export const jsonParam = <T extends string>(value: T): T =>
  ({ [JSON_PARAM]: value }) as unknown as T;

const isJsonParam = (value: unknown): value is JsonParam =>
  typeof value === "object" && value !== null && JSON_PARAM in value;

/**
 * Request parameters the way Zulip reads them: a string goes as it is, and
 * everything else (numbers, booleans, arrays, objects) as its JSON.
 * `undefined` and `null` values are left out.
 */
export const encodeParams = (
  params: Record<string, unknown> | undefined,
): URLSearchParams => {
  const encoded = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value === undefined || value === null) continue;
    if (isJsonParam(value))
      encoded.append(key, JSON.stringify(value[JSON_PARAM]));
    else if (typeof value === "string") encoded.append(key, value);
    else encoded.append(key, JSON.stringify(value));
  }
  return encoded;
};
