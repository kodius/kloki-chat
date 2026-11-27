/**
 * Everything a request to a Zulip server can fail with.
 *
 * `kind` says what to do about it:
 * - `network`: the request never got an answer. Retry.
 *   `connectionFailed` marks the ones that are routine when the device was
 *   asleep or offline, as opposed to a timeout or a TLS problem.
 * - `server`: a 5xx. Retry.
 * - `zulip`: the server refused the request, with a `code` saying why.
 * - `malformed`: an answer this app doesn't understand. A bug on one side.
 */
export type ApiErrorKind = "network" | "server" | "zulip" | "malformed";

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly routeName: string;
  readonly httpStatus: number | null;
  /** Zulip's error code, like `BAD_EVENT_QUEUE_ID`; only for `zulip`. */
  readonly code: string | null;
  readonly connectionFailed: boolean;
  readonly data: unknown;

  constructor(init: {
    kind: ApiErrorKind;
    routeName: string;
    message: string;
    httpStatus?: number | null;
    code?: string | null;
    connectionFailed?: boolean;
    data?: unknown;
    cause?: unknown;
  }) {
    super(`${init.routeName}: ${init.message}`, { cause: init.cause });
    this.name = "ApiError";
    this.kind = init.kind;
    this.routeName = init.routeName;
    this.httpStatus = init.httpStatus ?? null;
    this.code = init.code ?? null;
    this.connectionFailed = init.connectionFailed ?? false;
    this.data = init.data;
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The error for a response that isn't a 200 with a JSON object. */
export const apiErrorFromResponse = (
  routeName: string,
  httpStatus: number,
  json: unknown,
): ApiError => {
  if (httpStatus >= 400 && httpStatus <= 499 && isRecord(json)) {
    const { result, msg, code, ...data } = json;
    if (
      result === "error" &&
      typeof msg === "string" &&
      (code === undefined || typeof code === "string")
    ) {
      return new ApiError({
        kind: "zulip",
        routeName,
        httpStatus,
        code: code ?? "BAD_REQUEST",
        message: msg,
        data,
      });
    }
  }
  if (httpStatus >= 500 && httpStatus <= 599) {
    return new ApiError({
      kind: "server",
      routeName,
      httpStatus,
      message: `server error ${httpStatus}`,
      data: json,
    });
  }
  return new ApiError({
    kind: "malformed",
    routeName,
    httpStatus,
    message: `unexpected response, status ${httpStatus}`,
    data: json,
  });
};

/** The error for a request that threw before any response. */
export const apiErrorFromThrow = (
  routeName: string,
  cause: unknown,
  options: { timedOut?: boolean } = {},
): ApiError => {
  if (cause instanceof ApiError) return cause;
  const message = cause instanceof Error ? cause.message : String(cause);
  return new ApiError({
    kind: "network",
    routeName,
    message: options.timedOut ? "request timed out" : message,
    // fetch reports every failure to connect as a TypeError; a timeout is
    // ours, and means the connection looked alive but wasn't.
    connectionFailed: !options.timedOut,
    cause,
  });
};

export const isApiError = (error: unknown): error is ApiError =>
  error instanceof ApiError;
