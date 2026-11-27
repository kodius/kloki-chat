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

const ids = (messages: Message[]) => messages.map((message) => message.id);

describe("fetchInitial", () => {
  test("fetch the newest batch of the narrow", async () => {
    const messages = [
      dmMessage(otherUser, [selfUser]),
      dmMessage(selfUser, [otherUser]),
    ];
    const { view, requests } = setup([
      { messages, foundOldest: true, foundNewest: true },
    ]);
    await view.fetchInitial();
    assert.deepEqual(requests, [
      {
        narrow,
        anchor: "newest",
        includeAnchor: true,
        numBefore: FETCH_BATCH_SIZE,
        numAfter: 0,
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
      { messages: [], foundOldest: true, foundNewest: true },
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
      { messages: newer, foundOldest: false, foundNewest: true },
      { messages: older, foundOldest: true, foundNewest: false },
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

describe("handleMessage", () => {
  test("append a new message in the narrow", async () => {
    const { view } = setup([
      { messages: [], foundOldest: true, foundNewest: true },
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
      { messages: [], foundOldest: true, foundNewest: true },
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
      { messages: [message], foundOldest: true, foundNewest: true },
    ]);
    await view.fetchInitial();
    view.handleMessage(message);
    assert.deepEqual(ids(view.messages), [message.id]);
  });
});
