import assert from "node:assert/strict";
import { test } from "node:test";

import type { Reaction } from "../../../lib/zulip/types.ts";
import { applyReactionEvent, groupReactions } from "./reactions.ts";

const reaction = (
  userId: number,
  name: string,
  code: string,
  type: Reaction["reaction_type"] = "unicode_emoji",
): Reaction => ({
  user_id: userId,
  emoji_name: name,
  emoji_code: code,
  reaction_type: type,
});
const event = (op: string, r: Reaction) =>
  ({ id: 1, type: "reaction", op, message_id: 5, ...r }) as never;

const up = (userId: number) => reaction(userId, "+1", "1f44d");

test("by emoji, in the order each first appeared, with who and whether me", () => {
  const groups = groupReactions(
    [up(11), reaction(7, "tada", "1f389"), up(7), up(12)],
    7,
  );
  assert.deepEqual(
    groups.map((group) => [group.emojiName, group.userIds, group.selfReacted]),
    [
      ["+1", [11, 7, 12], true],
      ["tada", [7], true],
    ],
  );
  assert.deepEqual(groupReactions(undefined, 7), []);
});

test("the same name from the realm's emoji is another emoji", () => {
  const groups = groupReactions(
    [
      reaction(7, "kloki", "1f431"),
      reaction(11, "kloki", "204", "realm_emoji"),
    ],
    7,
  );
  assert.equal(groups.length, 2);
});

test("an alias of the same emoji is the same emoji", () => {
  const groups = groupReactions(
    [reaction(7, "+1", "1f44d"), reaction(11, "thumbs_up", "1f44d")],
    7,
  );
  assert.deepEqual(
    groups.map((group) => group.userIds),
    [[7, 11]],
  );
});

test("an event adds or removes one reaction", () => {
  const start = [up(11)];
  const added = applyReactionEvent(start, event("add", up(7)));
  assert.deepEqual(added, [up(11), up(7)]);
  assert.deepEqual(applyReactionEvent(added, event("remove", up(11))), [up(7)]);
  assert.deepEqual(applyReactionEvent(undefined, event("add", up(7))), [up(7)]);
});

test("an event that changes nothing gives the same array back", () => {
  const start = [up(11)];
  assert.equal(applyReactionEvent(start, event("add", up(11))), start);
  assert.equal(applyReactionEvent(start, event("remove", up(7))), start);
});
