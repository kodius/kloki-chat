import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  dmMessage,
  otherUser,
  selfUser,
  thirdUser,
} from "../../../lib/test/example-data.ts";
import type { Message } from "../../../lib/zulip/types.ts";
import { dmNarrow } from "../helpers/narrow.ts";
import {
  FETCH_BATCH_SIZE,
  MessageListView,
  type GetMessagesArgs,
  type GetMessagesResult,
} from "./message-list-view.ts";

const self = selfUser.user_id;
const narrow = dmNarrow([otherUser.user_id], self);

const setup = (responses: (GetMessagesResult | Error)[]) => {
  const requests: GetMessagesArgs[] = [];
  const view = new MessageListView({
    narrow,
    selfUserId: self,
    getMessages: async (args) => {
      requests.push(args);
      const next = responses.shift();
      if (!next) return new Promise(() => {});
      if (next instanceof Error) throw next;
      return next;
    },
  });
  return { view, requests };
};

/** Past every message: what the server answers when nothing is unread. */
const FAR = 10_000_000_000_000_000;

const ids = (messages: Message[]) => messages.map((message) => message.id);

describe("fetchInitial", () => {
  test("open at the first unread message", async () => {
    const read = [dmMessage(otherUser, [selfUser], { flags: ["read"] })];
    const unread = [
      dmMessage(otherUser, [selfUser]),
      dmMessage(otherUser, [selfUser]),
    ];
    const { view } = setup([
      {
        messages: [...read, ...unread],
        anchor: unread[0].id,
        foundOldest: true,
        foundNewest: true,
      },
    ]);
    await view.fetchInitial();
    assert.equal(view.initialAnchorMessageId, unread[0].id);
  });

  test("no anchor when everything is read", async () => {
    const { view } = setup([
      {
        messages: [dmMessage(otherUser, [selfUser], { flags: ["read"] })],
        anchor: FAR,
        foundOldest: true,
        foundNewest: true,
      },
    ]);
    await view.fetchInitial();
    assert.equal(view.initialAnchorMessageId, null);
  });

  test("fetch around the first unread of the narrow", async () => {
    const messages = [
      dmMessage(otherUser, [selfUser]),
      dmMessage(selfUser, [otherUser]),
    ];
    const { view, requests } = setup([
      { messages, anchor: FAR, foundOldest: true, foundNewest: true },
    ]);
    await view.fetchInitial();
    assert.deepEqual(requests, [
      {
        narrow,
        anchor: "first_unread",
        includeAnchor: true,
        numBefore: FETCH_BATCH_SIZE,
        numAfter: FETCH_BATCH_SIZE,
      },
    ]);
    assert.deepEqual(ids(view.messages), ids(messages));
    assert.equal(view.status, "idle");
    assert.equal(view.haveOldest, true);
    assert.equal(view.haveNewest, true);
  });

  test("failed, and retry from scratch", async () => {
    const { view, requests } = setup([
      new Error("offline"),
      { messages: [], anchor: FAR, foundOldest: true, foundNewest: true },
    ]);
    await view.fetchInitial();
    assert.equal(view.status, "failed");
    await view.fetchInitial();
    assert.equal(view.status, "idle");
    assert.equal(requests.length, 2);
  });
});

describe("fetchOlder", () => {
  test("fetch before the oldest, and prepend", async () => {
    const older = [dmMessage(otherUser, [selfUser])];
    const newer = [
      dmMessage(otherUser, [selfUser]),
      dmMessage(selfUser, [otherUser]),
    ];
    const { view, requests } = setup([
      { messages: newer, anchor: FAR, foundOldest: false, foundNewest: true },
      { messages: older, anchor: FAR, foundOldest: true, foundNewest: false },
    ]);
    await view.fetchInitial();
    await view.fetchOlder();
    assert.deepEqual(requests[1], {
      narrow,
      anchor: newer[0].id,
      includeAnchor: false,
      numBefore: FETCH_BATCH_SIZE,
      numAfter: 0,
    });
    assert.deepEqual(ids(view.messages), ids([...older, ...newer]));
    assert.equal(view.haveOldest, true);
  });

  test("no request once the oldest is in", async () => {
    const { view, requests } = setup([
      {
        messages: [dmMessage(otherUser, [selfUser])],
        anchor: FAR,
        foundOldest: true,
        foundNewest: true,
      },
    ]);
    await view.fetchInitial();
    await view.fetchOlder();
    assert.equal(requests.length, 1);
  });

  test("one request at a time", async () => {
    const { view, requests } = setup([
      {
        messages: [dmMessage(otherUser, [selfUser])],
        anchor: FAR,
        foundOldest: false,
        foundNewest: true,
      },
    ]);
    await view.fetchInitial();
    void view.fetchOlder();
    void view.fetchOlder();
    assert.equal(requests.length, 2);
    assert.equal(view.status, "fetchingOlder");
  });

  test("back off after a failure", async () => {
    const { view } = setup([
      {
        messages: [dmMessage(otherUser, [selfUser])],
        anchor: FAR,
        foundOldest: false,
        foundNewest: true,
      },
      new Error("offline"),
    ]);
    await view.fetchInitial();
    const statuses: string[] = [];
    view.subscribe(() => statuses.push(view.status));
    await view.fetchOlder();
    assert.deepEqual(statuses, ["fetchingOlder", "backoff", "idle"]);
  });
});

describe("fetchNewer", () => {
  test("fetch after the newest, and append; then take events", async () => {
    const first = [dmMessage(otherUser, [selfUser])];
    const later = [dmMessage(otherUser, [selfUser])];
    const { view, requests } = setup([
      {
        messages: first,
        anchor: first[0].id,
        foundOldest: true,
        foundNewest: false,
      },
      {
        messages: later,
        anchor: first[0].id,
        foundOldest: false,
        foundNewest: true,
      },
    ]);
    await view.fetchInitial();
    const early = dmMessage(otherUser, [selfUser]);
    view.handleMessage(early);
    assert.deepEqual(ids(view.messages), ids(first));

    await view.fetchNewer();
    assert.deepEqual(requests[1], {
      narrow,
      anchor: first[0].id,
      includeAnchor: false,
      numBefore: 0,
      numAfter: FETCH_BATCH_SIZE,
    });
    assert.deepEqual(ids(view.messages), ids([...first, ...later]));
    assert.equal(view.haveNewest, true);

    view.handleMessage(early);
    assert.equal(view.messages.length, 3);
  });
});

describe("handleFlagsUpdate", () => {
  test("mark the named messages read, and notify once", async () => {
    const messages = [
      dmMessage(otherUser, [selfUser]),
      dmMessage(otherUser, [selfUser]),
    ];
    const { view } = setup([
      {
        messages,
        anchor: messages[0].id,
        foundOldest: true,
        foundNewest: true,
      },
    ]);
    await view.fetchInitial();
    const untouched = view.messages[1];
    const before = view.version;
    view.handleFlagsUpdate({
      flag: "read",
      op: "add",
      messageIds: [messages[0].id],
      all: false,
    });
    assert.deepEqual(view.messages[0].flags, ["read"]);
    assert.equal(view.messages[1], untouched);
    assert.equal(view.version, before + 1);

    view.handleFlagsUpdate({
      flag: "read",
      op: "add",
      messageIds: [messages[0].id],
      all: false,
    });
    assert.equal(view.version, before + 1);
  });

  test("all messages at once", async () => {
    const messages = [
      dmMessage(otherUser, [selfUser]),
      dmMessage(otherUser, [selfUser]),
    ];
    const { view } = setup([
      {
        messages,
        anchor: messages[0].id,
        foundOldest: true,
        foundNewest: true,
      },
    ]);
    await view.fetchInitial();
    view.handleFlagsUpdate({
      flag: "read",
      op: "add",
      messageIds: [],
      all: true,
    });
    assert.deepEqual(
      view.messages.map((message) => message.flags),
      [["read"], ["read"]],
    );
  });
});

describe("handleMessage", () => {
  test("append a new message in the narrow", async () => {
    const { view } = setup([
      { messages: [], anchor: FAR, foundOldest: true, foundNewest: true },
    ]);
    await view.fetchInitial();
    const versionBefore = view.version;
    const message = dmMessage(otherUser, [selfUser]);
    view.handleMessage(message);
    assert.deepEqual(ids(view.messages), [message.id]);
    assert.ok(view.version > versionBefore);
  });

  test("not a message in another conversation", async () => {
    const { view } = setup([
      { messages: [], anchor: FAR, foundOldest: true, foundNewest: true },
    ]);
    await view.fetchInitial();
    view.handleMessage(dmMessage(thirdUser, [selfUser]));
    assert.deepEqual(view.messages, []);
  });

  test("not before the newest end is fetched", () => {
    const { view } = setup([]);
    view.handleMessage(dmMessage(otherUser, [selfUser]));
    assert.deepEqual(view.messages, []);
  });

  test("no duplicate when the fetch already had it", async () => {
    const message = dmMessage(otherUser, [selfUser]);
    const { view } = setup([
      {
        messages: [message],
        anchor: FAR,
        foundOldest: true,
        foundNewest: true,
      },
    ]);
    await view.fetchInitial();
    view.handleMessage(message);
    assert.deepEqual(ids(view.messages), [message.id]);
  });
});

describe("hidden messages", () => {
  const hidden = (message: Message) => message.subject === "muted";
  const visible = () => dmMessage(otherUser, [selfUser], { flags: ["read"] });
  const muted = () =>
    dmMessage(otherUser, [selfUser], { flags: ["read"], subject: "muted" });

  const setupHiding = (responses: GetMessagesResult[]) => {
    const requests: GetMessagesArgs[] = [];
    const view = new MessageListView({
      narrow,
      selfUserId: self,
      isVisible: (message) => !hidden(message),
      getMessages: async (args) => {
        requests.push(args);
        return responses.shift() ?? new Promise(() => {});
      },
    });
    return { view, requests };
  };

  test("left out of fetches and of events", async () => {
    const shown = visible();
    const { view } = setupHiding([
      {
        messages: [muted(), shown, muted()],
        anchor: FAR,
        foundOldest: true,
        foundNewest: true,
      },
    ]);
    await view.fetchInitial();
    view.handleMessage(muted());
    assert.deepEqual(ids(view.messages), [shown.id]);
  });

  test("the next fetch starts where the last one ended, hidden or not", async () => {
    const older = [muted(), muted()];
    const first = [muted(), visible(), muted()];
    const { view, requests } = setupHiding([
      { messages: first, anchor: FAR, foundOldest: false, foundNewest: false },
      {
        messages: older,
        anchor: first[0].id,
        foundOldest: false,
        foundNewest: false,
      },
    ]);
    await view.fetchInitial();
    await view.fetchOlder();
    assert.equal(requests[1].anchor, first[0].id);
    // A batch with nothing to show marks no run start.
    assert.equal(view.runStartIds.size, 0);
    void view.fetchOlder();
    assert.equal(requests[2].anchor, older[0].id);
  });
});
