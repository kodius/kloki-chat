import createClient, { type Client } from "openapi-fetch";

import { USER_AGENT } from "@/lib/user-agent";
import type { paths } from "@/zulip-schema";

import {
  ApiError,
  apiErrorFromResponse,
  apiErrorFromThrow,
} from "./api-error.ts";
import { encodeParams } from "./encode-params.ts";

export type ZulipAuth = { email: string; apiKey: string };

type RequestInit = { signal: AbortSignal; parseAs: "text" };

type RawResult = { data?: unknown; error?: unknown; response: Response };

type RequestOptions = {
  /** Give up after this long, as a network error. */
  timeoutMs?: number;
  /** Aborting it ends the request the same way. */
  signal?: AbortSignal;
};

/**
 * A connection to one Zulip realm, with or without an account.
 *
 * Call an endpoint through a function in `lib/zulip/routes/`, not directly:
 * those pass the right parameters and check what comes back.
 */
export type ZulipApi = {
  realmUrl: string;
  /** The `Authorization` header's value; null without an account. */
  authorization: string | null;
  client: Client<paths>;
  /**
   * Runs one request and returns the JSON object of a successful response.
   * Everything else is thrown as an `ApiError`.
   */
  request: (
    routeName: string,
    run: (init: RequestInit) => Promise<RawResult>,
    options?: RequestOptions,
  ) => Promise<Record<string, unknown>>;
};

const basicAuth = (auth: ZulipAuth): string =>
  `Basic ${btoa(unescape(encodeURIComponent(`${auth.email}:${auth.apiKey}`)))}`;

export const createZulipApi = (init: {
  realmUrl: string;
  auth?: ZulipAuth;
}): ZulipApi => {
  const authorization = init.auth ? basicAuth(init.auth) : null;
  const client = createClient<paths>({
    baseUrl: `${init.realmUrl}/api/v1`,
    headers: {
      "User-Agent": USER_AGENT,
      "Content-Type": "application/x-www-form-urlencoded",
      ...(authorization ? { Authorization: authorization } : {}),
    },
    // The API authenticates each request by its header. A session cookie left
    // by a sign-in would only add a second, conflicting identity.
    credentials: "omit",
    querySerializer: (query) =>
      encodeParams(query as Record<string, unknown>).toString(),
    bodySerializer: (body) =>
      encodeParams(body as unknown as Record<string, unknown>).toString(),
  });

  const request: ZulipApi["request"] = async (routeName, run, options = {}) => {
    const controller = new AbortController();
    let timedOut = false;
    const timer =
      options.timeoutMs === undefined
        ? undefined
        : setTimeout(() => {
            timedOut = true;
            controller.abort();
          }, options.timeoutMs);
    const abort = () => controller.abort();
    if (options.signal?.aborted) abort();
    options.signal?.addEventListener("abort", abort);

    let result: RawResult;
    try {
      result = await run({ signal: controller.signal, parseAs: "text" });
    } catch (cause) {
      throw apiErrorFromThrow(routeName, cause, { timedOut });
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", abort);
    }

    const { status } = result.response;
    if (status !== 200) {
      throw apiErrorFromResponse(routeName, status, result.error);
    }
    let json: unknown;
    try {
      json = JSON.parse(String(result.data));
    } catch {
      json = null;
    }
    if (typeof json !== "object" || json === null || Array.isArray(json)) {
      throw apiErrorFromResponse(routeName, status, null);
    }
    const body = json as Record<string, unknown>;
    if (body.result !== "success") {
      throw new ApiError({
        kind: "malformed",
        routeName,
        httpStatus: status,
        message: "a 200 response without `result: success`",
        data: body,
      });
    }
    return body;
  };

  return { realmUrl: init.realmUrl, authorization, client, request };
};
