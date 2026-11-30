import assert from "node:assert/strict";
import { test } from "node:test";

import {
  dmMessage,
  stream,
  streamMessage,
  otherUser,
  selfUser,
  thirdUser,
} from "../../../lib/test/example-data.ts";
import {
  apiNarrow,
  channelNarrow,
  dmNarrow,
  dmNarrowOfMessage,
  COMBINED_NARROW,
  narrowContains,
  narrowFromRouteParam,
  narrowOfMessage,
  narrowToRouteParam,
  narrowPath,
  topicNarrow,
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

const dev = stream({ stream_id: 5, name: "dev" });

test("a topic is the same topic in any case", () => {
  assert.equal(topicNarrow(5, "Plans").key, topicNarrow(5, "plans").key);
  assert.notEqual(topicNarrow(5, "plans").key, topicNarrow(6, "plans").key);
  // As the server spelled it, for showing and for requests.
  assert.equal(topicNarrow(5, "Plans").topic, "Plans");
});

test("narrow of a channel message is its topic", () => {
  const message = streamMessage(otherUser, dev, "Plans");
  assert.equal(
    narrowOfMessage(message, self)?.key,
    topicNarrow(5, "plans").key,
  );
  assert.equal(
    narrowContainsMessage(topicNarrow(5, "plans"), message, self),
    true,
  );
  assert.equal(
    narrowContainsMessage(topicNarrow(5, "other"), message, self),
    false,
  );
  assert.equal(narrowContainsMessage(channelNarrow(5), message, self), true);
  assert.equal(narrowContainsMessage(channelNarrow(6), message, self), false);
  assert.equal(
    narrowContainsMessage(dmNarrow([11], self), message, self),
    false,
  );
});

test("a channel holds its topics and no DM", () => {
  assert.equal(narrowContains(channelNarrow(5), topicNarrow(5, "a")), true);
  assert.equal(narrowContains(channelNarrow(5), topicNarrow(6, "a")), false);
  assert.equal(narrowContains(channelNarrow(5), dmNarrow([11], self)), false);
  assert.equal(narrowContains(topicNarrow(5, "a"), topicNarrow(5, "A")), true);
});

test("narrows for the API", () => {
  assert.deepEqual(apiNarrow(channelNarrow(5)), [
    { operator: "channel", operand: 5 },
  ]);
  assert.deepEqual(apiNarrow(topicNarrow(5, "Plans")), [
    { operator: "channel", operand: 5 },
    { operator: "topic", operand: "Plans" },
  ]);
});

test("paths", () => {
  assert.equal(narrowPath(1, dmNarrow([11], self)), "/account/1/dm/7,11");
  assert.equal(narrowPath(1, channelNarrow(5)), "/account/1/channel/5");
  assert.equal(
    narrowPath(1, topicNarrow(5, "a/b & c")),
    "/account/1/channel/5?topic=a%2Fb%20%26%20c",
  );
  // The topic without a name is still a topic.
  assert.equal(
    narrowPath(1, topicNarrow(5, "")),
    "/account/1/channel/5?topic=",
  );
});

test("round-trip through one route parameter", () => {
  for (const narrow of [
    dmNarrow([11, 12], self),
    channelNarrow(5),
    topicNarrow(5, "a: b / c"),
    topicNarrow(5, ""),
    COMBINED_NARROW,
  ]) {
    assert.equal(
      narrowFromRouteParam(narrowToRouteParam(narrow), self)?.key,
      narrow.key,
    );
  }
  assert.equal(
    narrowFromRouteParam("topic:5:a: b / c", self)?.kind === "topic" &&
      (narrowFromRouteParam("topic:5:a: b / c", self) as { topic: string })
        .topic,
    "a: b / c",
  );
  for (const bad of [
    undefined,
    "",
    "topic:x:y",
    "channel:abc",
    "dm:",
    "what",
  ]) {
    assert.equal(narrowFromRouteParam(bad, self), null, String(bad));
  }
});
