import assert from "node:assert/strict";
import { test } from "node:test";

import {
  dmMessage,
  otherUser,
  selfUser,
  thirdUser,
} from "../../../lib/test/example-data.ts";
import { RecentDmConversations } from "./recent-dm-conversations.ts";

const self = selfUser.user_id;
const keys = (recent: RecentDmConversations) =>
  recent.sorted.map((entry) => entry.narrow.key);

test("sort the snapshot's conversations latest first", () => {
  const recent = new RecentDmConversations(
    [
      { max_message_id: 10, user_ids: [11] },
      { max_message_id: 30, user_ids: [11, 12] },
      { max_message_id: 20, user_ids: [] },
    ],
    self,
  );
  assert.deepEqual(keys(recent), ["dm:7,11,12", "dm:7", "dm:7,11"]);
});

test("move a conversation to the top on a new message", () => {
  const recent = new RecentDmConversations(
    [
      { max_message_id: 10, user_ids: [11] },
      { max_message_id: 20, user_ids: [12] },
    ],
    self,
  );
  recent.handleMessage(dmMessage(otherUser, [selfUser], { id: 30 }));
  assert.deepEqual(keys(recent), ["dm:7,11", "dm:7,12"]);
  assert.equal(recent.sorted[0].maxMessageId, 30);
});

test("add a new conversation at the top", () => {
  const recent = new RecentDmConversations(
    [{ max_message_id: 10, user_ids: [11] }],
    self,
  );
  recent.handleMessage(dmMessage(selfUser, [otherUser, thirdUser], { id: 40 }));
  assert.deepEqual(keys(recent), ["dm:7,11,12", "dm:7,11"]);
});

test("no change for an older message", () => {
  const recent = new RecentDmConversations(
    [
      { max_message_id: 50, user_ids: [11] },
      { max_message_id: 40, user_ids: [12] },
    ],
    self,
  );
  recent.handleMessage(dmMessage(otherUser, [selfUser], { id: 30 }));
  assert.deepEqual(keys(recent), ["dm:7,11", "dm:7,12"]);
  assert.equal(recent.sorted[0].maxMessageId, 50);
});

test("ignore channel messages", () => {
  const recent = new RecentDmConversations([], self);
  recent.handleMessage({
    ...dmMessage(otherUser, [selfUser]),
    type: "stream",
    display_recipient: "x",
  });
  assert.deepEqual(keys(recent), []);
});
