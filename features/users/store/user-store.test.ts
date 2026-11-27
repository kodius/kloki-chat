import assert from "node:assert/strict";
import { test } from "node:test";

import { otherUser, snapshot, user } from "../../../lib/test/example-data.ts";
import { UserStore } from "./user-store.ts";

test("users from every list in the snapshot", () => {
  const store = new UserStore(
    snapshot({
      realm_non_active_users: [user({ user_id: 50, is_active: undefined })],
      cross_realm_bots: [user({ user_id: 60, is_bot: true })],
    }),
  );
  assert.equal(store.get(otherUser.user_id)?.fullName, "Ana");
  assert.equal(store.get(50)?.isActive, false);
  assert.equal(store.get(60)?.isBot, true);
  assert.equal(store.get(999), null);
});

test("add, update and deactivate by events", () => {
  const store = new UserStore(snapshot());
  store.handleRealmUserEvent({
    id: 1,
    type: "realm_user",
    op: "add",
    person: user({ user_id: 70, full_name: "New" }),
  });
  assert.equal(store.get(70)?.fullName, "New");

  store.handleRealmUserEvent({
    id: 2,
    type: "realm_user",
    op: "update",
    person: { user_id: 70, full_name: "Renamed" },
  });
  store.handleRealmUserEvent({
    id: 3,
    type: "realm_user",
    op: "update",
    person: { user_id: 70, avatar_url: "/a.png" },
  });
  assert.equal(store.get(70)?.fullName, "Renamed");
  assert.equal(store.get(70)?.avatarUrl, "/a.png");

  store.handleRealmUserEvent({
    id: 4,
    type: "realm_user",
    op: "remove",
    person: { user_id: 70 },
  });
  assert.equal(store.get(70)?.isActive, false);
});
