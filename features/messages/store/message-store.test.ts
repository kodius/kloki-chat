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

const setup = (send: MessagesApi["sendMessage"]) => {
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
      sendMessage: (args) => {
        sent.push(args);
        return send(args);
      },
    },
    outbox,
    selfUserId: self,
    queueId: "queue-1",
  });
  return { store, outbox, sent };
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
