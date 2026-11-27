import assert from "node:assert/strict";
import { test } from "node:test";

import {
  dmMessage,
  otherUser,
  selfUser,
  thirdUser,
} from "../../../lib/test/example-data.ts";
import {
  dmNarrow,
  dmNarrowOfMessage,
  narrowContainsMessage,
  narrowFromParam,
  narrowToParam,
  otherRecipientIds,
} from "./narrow.ts";

const self = selfUser.user_id;

test("same narrow whatever the order or duplicates", () => {
  assert.equal(
    dmNarrow([12, 11], self).key,
    dmNarrow([11, 12, self, 11], self).key,
  );
  assert.deepEqual(dmNarrow([12, 11], self).allRecipientIds, [7, 11, 12]);
});

test("a DM with oneself has no other recipients", () => {
  assert.deepEqual(otherRecipientIds(dmNarrow([], self), self), []);
});

test("narrow of a DM message, from either side", () => {
  const sent = dmMessage(selfUser, [otherUser]);
  const received = dmMessage(otherUser, [selfUser]);
  assert.equal(dmNarrowOfMessage(sent, self)?.key, dmNarrow([11], self).key);
  assert.equal(
    dmNarrowOfMessage(received, self)?.key,
    dmNarrow([11], self).key,
  );
});

test("no narrow for a channel message", () => {
  assert.equal(
    dmNarrowOfMessage({ type: "stream", display_recipient: "general" }, self),
    null,
  );
});

test("a group DM is not the 1:1 with one of its members", () => {
  const group = dmMessage(otherUser, [selfUser, thirdUser]);
  assert.equal(narrowContainsMessage(dmNarrow([11], self), group, self), false);
  assert.equal(
    narrowContainsMessage(dmNarrow([11, 12], self), group, self),
    true,
  );
});

test("round-trip through a route param", () => {
  const narrow = dmNarrow([12, 11], self);
  assert.equal(narrowFromParam(narrowToParam(narrow), self)?.key, narrow.key);
  assert.equal(narrowFromParam("1,x", self), null);
  assert.equal(narrowFromParam("", self), null);
});
