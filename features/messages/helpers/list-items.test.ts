import assert from "node:assert/strict";
import { test } from "node:test";

import {
  dmMessage,
  otherUser,
  selfUser,
  stream,
  streamMessage,
} from "../../../lib/test/example-data.ts";
import { dmNarrow, topicNarrow } from "./narrow.ts";
import { buildListItems } from "./list-items.ts";

const noon = new Date(2026, 10, 27, 12, 0).getTime() / 1000;
const minute = 60;

const shape = (items: ReturnType<typeof buildListItems>) =>
  items.map((item) =>
    item.kind === "date" || item.kind === "unreadMarker"
      ? item.kind
      : item.kind === "recipient"
        ? item.narrow.kind === "topic"
          ? `${item.showChannel ? "channel+" : ""}topic:${item.narrow.topic}`
          : "dm"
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

const dev = stream({ name: "dev" });
const inTopic = (topic: string, offset: number) =>
  streamMessage(otherUser, dev, topic, { timestamp: noon + offset });

test("a topic row where the topic changes, never without asking", () => {
  const messages = [
    inTopic("plans", 0),
    inTopic("Plans", minute),
    inTopic("lunch", 2 * minute),
  ];
  assert.deepEqual(
    shape(
      buildListItems(messages, [], selfUser.user_id, {
        recipientHeaders: "topic",
      }),
    ),
    [
      "date",
      "topic:plans",
      "message+sender",
      "message",
      "topic:lunch",
      "message+sender",
    ],
  );
  assert.deepEqual(shape(buildListItems(messages, [], selfUser.user_id)), [
    "date",
    "message+sender",
    "message",
    "message",
  ]);
});

test("the topic row again after a new day", () => {
  const day = 24 * 60 * minute;
  assert.deepEqual(
    shape(
      buildListItems([inTopic("plans", 0), inTopic("plans", day)], [], 7, {
        recipientHeaders: "topic",
      }),
    ),
    [
      "date",
      "topic:plans",
      "message+sender",
      "date",
      "topic:plans",
      "message+sender",
    ],
  );
});

test("the message that was first keeps its topic row after a prepend", () => {
  const first = inTopic("plans", minute);
  const before = buildListItems([first], [], 7, {
    recipientHeaders: "topic",
    haveOldest: false,
  });
  const after = buildListItems([inTopic("plans", 0), first], [], 7, {
    recipientHeaders: "topic",
    haveOldest: false,
    runStartIds: new Set([first.id]),
  });
  assert.deepEqual(shape(before), ["topic:plans", "message+sender"]);
  assert.deepEqual(shape(after), [
    "topic:plans",
    "message+sender",
    "topic:plans",
    "message+sender",
  ]);
  // The rows that were there are there still, under the same keys.
  assert.deepEqual(
    after.slice(2).map((item) => item.key),
    before.map((item) => item.key),
  );
});

test("an unsent message shows under its topic", () => {
  const items = buildListItems(
    [inTopic("plans", 0)],
    [
      {
        localId: "1",
        narrow: topicNarrow(dev.stream_id, "lunch"),
        content: "x",
        createdAt: (noon + minute) * 1000,
        state: "sending",
      },
    ],
    7,
    { recipientHeaders: "topic" },
  );
  assert.deepEqual(shape(items), [
    "date",
    "topic:plans",
    "message+sender",
    "topic:lunch",
    "outbox+sender",
  ]);
});

test("where channels and DMs mix, each conversation is named", () => {
  const items = buildListItems(
    [
      inTopic("plans", 0),
      dmMessage(otherUser, [selfUser], { timestamp: noon + minute }),
      dmMessage(selfUser, [otherUser], { timestamp: noon + 2 * minute }),
      inTopic("plans", 3 * minute),
    ],
    [],
    selfUser.user_id,
    { recipientHeaders: "all" },
  );
  assert.deepEqual(shape(items), [
    "date",
    "channel+topic:plans",
    "message+sender",
    "dm",
    "message+sender",
    "message+sender",
    "channel+topic:plans",
    "message+sender",
  ]);
});
