import assert from "node:assert/strict";
import { test } from "node:test";

import {
  dmMessage,
  otherUser,
  selfUser,
} from "../../../lib/test/example-data.ts";
import { dmNarrow } from "./narrow.ts";
import { buildListItems } from "./list-items.ts";

const noon = new Date(2026, 10, 27, 12, 0).getTime() / 1000;
const minute = 60;

const shape = (items: ReturnType<typeof buildListItems>) =>
  items.map((item) =>
    item.kind === "date"
      ? "date"
      : `${item.kind}${item.showSender ? "+sender" : ""}`,
  );

test("a date row, then runs by sender", () => {
  const items = buildListItems(
    [
      dmMessage(otherUser, [selfUser], { timestamp: noon }),
      dmMessage(otherUser, [selfUser], { timestamp: noon + minute }),
      dmMessage(selfUser, [otherUser], { timestamp: noon + 2 * minute }),
    ],
    [],
    selfUser.user_id,
  );
  assert.deepEqual(shape(items), [
    "date",
    "message+sender",
    "message",
    "message+sender",
  ]);
});

test("a long pause starts a new run", () => {
  const items = buildListItems(
    [
      dmMessage(otherUser, [selfUser], { timestamp: noon }),
      dmMessage(otherUser, [selfUser], { timestamp: noon + 10 * minute }),
    ],
    [],
    selfUser.user_id,
  );
  assert.deepEqual(shape(items), ["date", "message+sender", "message+sender"]);
});

test("a new day gets a date row and shows the sender again", () => {
  const items = buildListItems(
    [
      dmMessage(otherUser, [selfUser], { timestamp: noon }),
      dmMessage(otherUser, [selfUser], { timestamp: noon + 24 * 60 * minute }),
    ],
    [],
    selfUser.user_id,
  );
  assert.deepEqual(shape(items), [
    "date",
    "message+sender",
    "date",
    "message+sender",
  ]);
});

test("the outbox continues the self user's run", () => {
  const narrow = dmNarrow([otherUser.user_id], selfUser.user_id);
  const items = buildListItems(
    [dmMessage(selfUser, [otherUser], { timestamp: noon })],
    [
      {
        localId: "1",
        narrow,
        content: "x",
        createdAt: (noon + minute) * 1000,
        state: "sending",
      },
    ],
    selfUser.user_id,
  );
  assert.deepEqual(shape(items), ["date", "message+sender", "outbox"]);
});
