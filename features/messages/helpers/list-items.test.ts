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
    item.kind === "date" || item.kind === "unreadMarker"
      ? item.kind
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

test("the unread marker sits above the first unread, which shows its sender", () => {
  const messages = [
    dmMessage(otherUser, [selfUser], { timestamp: noon }),
    dmMessage(otherUser, [selfUser], { timestamp: noon + minute }),
  ];
  const items = buildListItems(messages, [], selfUser.user_id, {
    firstUnreadMessageId: messages[1].id,
  });
  assert.deepEqual(shape(items), [
    "date",
    "message+sender",
    "unreadMarker",
    "message+sender",
  ]);
});

test("rows above stay as they were when older messages are prepended", () => {
  const older = dmMessage(otherUser, [selfUser], { timestamp: noon - minute });
  const loaded = [
    dmMessage(otherUser, [selfUser], { timestamp: noon }),
    dmMessage(otherUser, [selfUser], { timestamp: noon + minute }),
  ];
  const self = selfUser.user_id;

  const before = buildListItems(loaded, [], self, { haveOldest: false });
  // No date row yet: what comes before the first loaded message is unknown.
  assert.deepEqual(shape(before), ["message+sender", "message"]);

  const after = buildListItems([older, ...loaded], [], self, {
    haveOldest: true,
    runStartIds: new Set([loaded[0].id]),
  });
  assert.deepEqual(shape(after), [
    "date",
    "message+sender",
    "message+sender",
    "message",
  ]);
  // Every row that was there is still there, unchanged.
  assert.deepEqual(after.slice(-2), before);
});

test("a date row is inserted at the seam when the older batch is another day", () => {
  const older = dmMessage(otherUser, [selfUser], {
    timestamp: noon - 24 * 60 * minute,
  });
  const loaded = [dmMessage(otherUser, [selfUser], { timestamp: noon })];
  const before = buildListItems(loaded, [], selfUser.user_id, {
    haveOldest: false,
  });
  const after = buildListItems([older, ...loaded], [], selfUser.user_id, {
    haveOldest: false,
    runStartIds: new Set([loaded[0].id]),
  });
  assert.deepEqual(shape(after), ["message+sender", "date", "message+sender"]);
  assert.deepEqual(after.slice(-1), before);
});
