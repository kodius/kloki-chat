import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  dmMessage,
  otherUser,
  selfUser,
} from "../../../lib/test/example-data.ts";
import { dmNarrow } from "../helpers/narrow.ts";
import { MessageStore, type MessagesApi } from "./message-store.ts";
import { Outbox } from "./outbox.ts";

const self = selfUser.user_id;
const narrow = dmNarrow([otherUser.user_id], self);

type Batch = Awaited<ReturnType<MessagesApi["markNarrowBatchRead"]>>;

const setup = (
  send: MessagesApi["sendMessage"],
  batches: (Batch | Error)[] = [],
) => {
  const batchRequests: Parameters<MessagesApi["markNarrowBatchRead"]>[0][] = [];
  const sent: Parameters<MessagesApi["sendMessage"]>[0][] = [];
  const outbox = new Outbox();
  const store = new MessageStore({
    api: {
      getMessages: async () => ({
        messages: [],
        anchor: 0,
        foundOldest: true,
        foundNewest: true,
      }),
      markMessagesRead: async () => {},
      getRawContent: async () => "",
      editContent: async () => {},
      markNarrowBatchRead: async (args) => {
        batchRequests.push(args);
        const next = batches.shift();
        if (!next || next instanceof Error) throw next ?? new Error("no more");
        return next;
      },
      sendMessage: (args) => {
        sent.push(args);
        return send(args);
      },
    },
    outbox,
    selfUserId: self,
    queueId: "queue-1",
  });
  return { store, outbox, sent, batchRequests };
};

const states = (outbox: Outbox) =>
  outbox.messages.map((message) => message.state);

describe("sendMessage", () => {
  test("show at once, then sent", async () => {
    let resolve!: () => void;
    const { store, outbox, sent } = setup(
      () => new Promise((r) => (resolve = r)),
    );
    const done = store.sendMessage(narrow, "Hi", 5000);
    assert.deepEqual(states(outbox), ["sending"]);
    assert.equal(outbox.messages[0].content, "Hi");
    assert.equal(sent[0].queueId, "queue-1");
    assert.equal(sent[0].localId, outbox.messages[0].localId);
    resolve();
    await done;
    assert.deepEqual(states(outbox), ["sent"]);
  });

  test("the event replaces the local copy", async () => {
    const { store, outbox, sent } = setup(async () => {});
    await store.sendMessage(narrow, "Hi");
    store.handleMessageEvent({
      id: 1,
      type: "message",
      message: dmMessage(selfUser, [otherUser]),
      flags: ["read"],
      local_message_id: sent[0].localId,
    });
    assert.deepEqual(outbox.messages, []);
  });

  test("the event may come before the response", async () => {
    let resolve!: () => void;
    const { store, outbox, sent } = setup(
      () => new Promise((r) => (resolve = r)),
    );
    const done = store.sendMessage(narrow, "Hi");
    store.handleMessageEvent({
      id: 1,
      type: "message",
      message: dmMessage(selfUser, [otherUser]),
      flags: [],
      local_message_id: sent[0].localId,
    });
    resolve();
    await done;
    assert.deepEqual(outbox.messages, []);
  });

  test("failed, then retried with the same text", async () => {
    let fail = true;
    const { store, outbox, sent } = setup(async () => {
      if (fail) throw new Error("offline");
    });
    await store.sendMessage(narrow, "Hi");
    assert.deepEqual(states(outbox), ["failed"]);
    fail = false;
    await store.retry(outbox.messages[0].localId);
    assert.deepEqual(states(outbox), ["sent"]);
    assert.equal(sent.length, 2);
    assert.equal(sent[1].content, "Hi");
    assert.equal(sent[1].localId, sent[0].localId);
  });

  test("local ids increase", () => {
    const outbox = new Outbox();
    const a = Number(outbox.nextLocalId(100));
    const b = Number(outbox.nextLocalId(100));
    const c = Number(outbox.nextLocalId(50));
    assert.ok(a < b && b < c);
  });
});

describe("handleMessageEvent", () => {
  test("take the flags from beside the message", () => {
    const { store } = setup(async () => {});
    const message = store.handleMessageEvent({
      id: 1,
      type: "message",
      message: dmMessage(otherUser, [selfUser], { flags: undefined as never }),
      flags: ["mentioned"],
    });
    assert.deepEqual(message?.flags, ["mentioned"]);
  });

  test("hand the message to open views", async () => {
    const { store } = setup(async () => {});
    const view = store.openView(narrow);
    await view.fetchInitial();
    const message = dmMessage(otherUser, [selfUser]);
    store.handleMessageEvent({ id: 1, type: "message", message, flags: [] });
    assert.deepEqual(
      view.messages.map((m) => m.id),
      [message.id],
    );

    store.closeView(view);
    store.handleMessageEvent({
      id: 2,
      type: "message",
      message: dmMessage(otherUser, [selfUser]),
      flags: [],
    });
    assert.equal(view.messages.length, 1);
  });
});

describe("outbox across stores", () => {
  test("a new store drops what was sent, keeps what failed", async () => {
    const outbox = new Outbox();
    outbox.add({
      localId: "1",
      narrow,
      content: "a",
      createdAt: 0,
      state: "sent",
    });
    outbox.add({
      localId: "2",
      narrow,
      content: "b",
      createdAt: 0,
      state: "failed",
    });
    outbox.dropSent();
    assert.deepEqual(
      outbox.messages.map((m) => m.localId),
      ["2"],
    );
  });
});

describe("markNarrowAsRead", () => {
  const batch = (
    updatedCount: number,
    lastProcessedId: number | null,
    foundNewest: boolean,
  ): Batch => ({ updatedCount, lastProcessedId, foundNewest });

  test("batch after batch until the newest, each from where the last ended", async () => {
    const { store, batchRequests } = setup(async () => {}, [
      batch(1000, 5000, false),
      batch(1000, 9000, false),
      batch(12, 9500, true),
    ]);
    assert.equal(await store.markNarrowAsRead(narrow), 2012);
    assert.deepEqual(
      batchRequests.map((request) => request.anchor),
      ["oldest", 5000, 9000],
    );
    assert.equal(batchRequests[0].narrow.key, narrow.key);
  });

  test("a failed batch rejects", async () => {
    const { store } = setup(async () => {}, [
      batch(1000, 5000, false),
      new Error("offline"),
    ]);
    await assert.rejects(store.markNarrowAsRead(narrow));
  });

  test("an empty batch that claims more to come ends it", async () => {
    const { store, batchRequests } = setup(async () => {}, [
      batch(0, null, false),
    ]);
    assert.equal(await store.markNarrowAsRead(narrow), 0);
    assert.equal(batchRequests.length, 1);
  });
});
