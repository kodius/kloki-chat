import assert from "node:assert/strict";
import { test } from "node:test";

import { apiErrorFromResponse, apiErrorFromThrow } from "./api-error.ts";

test("zulip error from a 4xx with the error shape", () => {
  const error = apiErrorFromResponse("getEvents", 400, {
    result: "error",
    msg: "Bad event queue ID: abc",
    code: "BAD_EVENT_QUEUE_ID",
    queue_id: "abc",
  });
  assert.equal(error.kind, "zulip");
  assert.equal(error.code, "BAD_EVENT_QUEUE_ID");
  assert.equal(error.httpStatus, 400);
  assert.deepEqual(error.data, { queue_id: "abc" });
});

test("code defaults to BAD_REQUEST", () => {
  const error = apiErrorFromResponse("x", 400, { result: "error", msg: "no" });
  assert.equal(error.code, "BAD_REQUEST");
});

test("server error from a 5xx, whatever the body", () => {
  assert.equal(apiErrorFromResponse("x", 502, null).kind, "server");
  assert.equal(
    apiErrorFromResponse("x", 500, { result: "error", msg: "oops" }).kind,
    "server",
  );
});

test("malformed for anything else", () => {
  assert.equal(apiErrorFromResponse("x", 400, "<html>").kind, "malformed");
  assert.equal(apiErrorFromResponse("x", 200, null).kind, "malformed");
  assert.equal(apiErrorFromResponse("x", 302, {}).kind, "malformed");
});

test("network error from a throw; a timeout is not a failed connection", () => {
  const failed = apiErrorFromThrow(
    "x",
    new TypeError("Network request failed"),
  );
  assert.equal(failed.kind, "network");
  assert.equal(failed.connectionFailed, true);

  const timedOut = apiErrorFromThrow("x", new Error("aborted"), {
    timedOut: true,
  });
  assert.equal(timedOut.connectionFailed, false);
});
