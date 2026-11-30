import assert from "node:assert/strict";
import { test } from "node:test";

import {
  INITIAL_REMOTE_SETTING,
  requestValue,
  settle,
  shownValue,
  type RemoteSettingState,
} from "./remote-setting.ts";

const initial: RemoteSettingState<boolean> = INITIAL_REMOTE_SETTING;

test("the server's value until something is asked for, then that", () => {
  assert.equal(shownValue(initial, false), false);
  assert.equal(shownValue(requestValue(true), false), true);
});

test("let go once the server has it", () => {
  const settled = settle(requestValue(true), { kind: "server", value: true });
  assert.equal(settled.requested, null);
  assert.equal(shownValue(settled, true), true);
});

test("a failed request goes back to the server's value", () => {
  const settled = settle(requestValue(true), { kind: "failed", value: true });
  assert.equal(shownValue(settled, false), false);
});

test("the end of an older request doesn't undo a newer one", () => {
  // On, then off again before the first answer: "off" stays shown when the
  // "on" request fails, or when the server passes through "on".
  const state = requestValue(false);
  assert.equal(settle(state, { kind: "failed", value: true }), state);
  assert.equal(settle(state, { kind: "server", value: true }), state);
});

test("nothing asked for, nothing to settle", () => {
  assert.equal(settle(initial, { kind: "server", value: true }), initial);
});
