import assert from "node:assert/strict";
import { test } from "node:test";

import {
  dmMessage,
  otherUser,
  selfUser,
} from "../../../lib/test/example-data.ts";
import { unreadThrough } from "./unread-through.ts";

test("the seen message and every unread one before it, not the ones after", () => {
  const messages = [
    dmMessage(otherUser, [selfUser], { flags: ["read"] }),
    dmMessage(otherUser, [selfUser]),
    dmMessage(otherUser, [selfUser]),
    dmMessage(otherUser, [selfUser]),
  ];
  assert.deepEqual(unreadThrough(messages, messages[2].id), [
    messages[1].id,
    messages[2].id,
  ]);
});

test("nothing when all up to there is read", () => {
  const messages = [
    dmMessage(otherUser, [selfUser], { flags: ["read"] }),
    dmMessage(otherUser, [selfUser]),
  ];
  assert.deepEqual(unreadThrough(messages, messages[0].id), []);
});
