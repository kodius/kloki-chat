import assert from "node:assert/strict";
import { test } from "node:test";

import { UserStatusStore } from "./user-status.ts";

const event = (fields: Record<string, unknown>) =>
  ({ id: 1, type: "user_status", ...fields }) as never;

test("from the snapshot; nothing for a user who set nothing", () => {
  const store = new UserStatusStore({
    11: {
      status_text: "Na ručku",
      emoji_name: "pizza",
      emoji_code: "1f355",
      reaction_type: "unicode_emoji",
    },
    12: { status_text: "" },
  });
  assert.deepEqual(store.get(11), {
    text: "Na ručku",
    emoji: { name: "pizza", code: "1f355", reactionType: "unicode_emoji" },
  });
  assert.equal(store.get(12), null);
  assert.equal(new UserStatusStore(undefined).get(1), null);
});

test("an event changes only what it names", () => {
  const store = new UserStatusStore({
    11: { status_text: "Na ručku", emoji_name: "pizza", emoji_code: "1f355" },
  });
  store.handleUserStatusEvent(
    event({ user_id: 11, status_text: "Na sastanku" }),
  );
  assert.equal(store.get(11)?.text, "Na sastanku");
  assert.equal(store.get(11)?.emoji?.name, "pizza");
  store.handleUserStatusEvent(
    event({ user_id: 11, emoji_name: "", emoji_code: "", reaction_type: "" }),
  );
  assert.deepEqual(store.get(11), { text: "Na sastanku", emoji: null });
});

test("cleared altogether, the user has no status", () => {
  const store = new UserStatusStore({ 11: { status_text: "x" } });
  store.handleUserStatusEvent(event({ user_id: 11, status_text: "" }));
  assert.equal(store.get(11), null);
  store.handleUserStatusEvent(event({ user_id: 12, away: true }));
  assert.equal(store.get(12), null);
});
