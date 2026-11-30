import assert from "node:assert/strict";
import { test } from "node:test";

import { UserGroupStore } from "./user-group-store.ts";

const event = (fields: Record<string, unknown>) =>
  ({ id: 1, type: "user_group", ...fields }) as never;
const group = (id: number, name: string, members: number[] = []) => ({
  id,
  name,
  members,
  is_system_group: false,
});

test("groups from the snapshot; none on a server that sends none", () => {
  const store = new UserGroupStore({
    realm_user_groups: [group(1, "dev", [7])],
  });
  assert.equal(store.get(1)?.name, "dev");
  assert.equal(store.isMember(1, 7), true);
  assert.equal(store.isMember(1, 8), false);
  assert.equal(store.isMember(9, 7), false);
  assert.deepEqual([...new UserGroupStore({}).all()], []);
});

test("added, renamed, deactivated, removed", () => {
  const store = new UserGroupStore({ realm_user_groups: [] });
  store.handleUserGroupEvent(event({ op: "add", group: group(2, "design") }));
  store.handleUserGroupEvent(
    event({ op: "update", group_id: 2, data: { name: "designers" } }),
  );
  assert.equal(store.get(2)?.name, "designers");
  store.handleUserGroupEvent(
    event({ op: "update", group_id: 2, data: { deactivated: true } }),
  );
  assert.equal(store.get(2)?.deactivated, true);
  store.handleUserGroupEvent(event({ op: "remove", group_id: 2 }));
  assert.equal(store.get(2), null);
});

test("members come and go", () => {
  const store = new UserGroupStore({
    realm_user_groups: [group(1, "dev", [7])],
  });
  store.handleUserGroupEvent(
    event({ op: "add_members", group_id: 1, user_ids: [7, 11] }),
  );
  assert.deepEqual(store.get(1)?.members, [7, 11]);
  store.handleUserGroupEvent(
    event({ op: "remove_members", group_id: 1, user_ids: [7] }),
  );
  assert.deepEqual(store.get(1)?.members, [11]);
});
