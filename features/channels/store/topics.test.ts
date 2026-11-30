import assert from "node:assert/strict";
import { test } from "node:test";

import {
  dmMessage,
  otherUser,
  selfUser,
  stream,
  streamMessage,
} from "../../../lib/test/example-data.ts";
import type { ChannelTopic } from "../../../lib/zulip/types.ts";
import { Topics } from "./topics.ts";

const dev = stream({ name: "dev" });

const setup = (topics: ChannelTopic[] | Error) => {
  let calls = 0;
  const store = new Topics(async () => {
    calls++;
    if (topics instanceof Error) throw topics;
    return topics;
  });
  return { store, calls: () => calls };
};

const names = (store: Topics) =>
  store.channelTopics(dev.stream_id)?.map((topic) => topic.name);

test("nothing until fetched, then latest first", async () => {
  const { store } = setup([
    { name: "old", max_id: 5 },
    { name: "new", max_id: 9 },
  ]);
  assert.equal(store.channelTopics(dev.stream_id), null);
  await store.fetch(dev.stream_id);
  assert.deepEqual(names(store), ["new", "old"]);
});

test("one request for calls made together, none once fetched", async () => {
  const { store, calls } = setup([]);
  await Promise.all([store.fetch(dev.stream_id), store.fetch(dev.stream_id)]);
  await store.fetch(dev.stream_id);
  assert.equal(calls(), 1);
});

test("a failed fetch rejects and can be tried again", async () => {
  const { store, calls } = setup(new Error("offline"));
  await assert.rejects(store.fetch(dev.stream_id));
  await assert.rejects(store.fetch(dev.stream_id));
  assert.equal(calls(), 2);
  assert.equal(store.channelTopics(dev.stream_id), null);
});

test("a message raises its topic, or adds a new one", async () => {
  const { store } = setup([
    { name: "plans", max_id: 5 },
    { name: "lunch", max_id: 9 },
  ]);
  await store.fetch(dev.stream_id);
  const version = store.version;
  // Same topic, another case: the newer spelling shows.
  store.handleMessage(streamMessage(otherUser, dev, "Plans"));
  assert.deepEqual(names(store), ["Plans", "lunch"]);
  store.handleMessage(streamMessage(otherUser, dev, "fresh"));
  assert.deepEqual(names(store), ["fresh", "Plans", "lunch"]);
  assert.equal(store.version, version + 2);
});

test("messages elsewhere change nothing", async () => {
  const { store } = setup([{ name: "plans", max_id: 5 }]);
  // Not fetched yet: the fetch will bring everything.
  store.handleMessage(streamMessage(otherUser, dev, "early"));
  assert.equal(store.channelTopics(dev.stream_id), null);
  await store.fetch(dev.stream_id);
  const version = store.version;
  store.handleMessage(dmMessage(otherUser, [selfUser]));
  store.handleMessage(streamMessage(otherUser, stream(), "plans"));
  // Older than what is known: an event that raced with the fetch.
  store.handleMessage(streamMessage(otherUser, dev, "plans", { id: 3 }));
  assert.equal(store.version, version);
});

test("a move lists the new topic", async () => {
  const { store } = setup([{ name: "plans", max_id: 5 }]);
  await store.fetch(dev.stream_id);
  store.handleUpdateMessageEvent({
    id: 1,
    type: "update_message",
    stream_id: dev.stream_id,
    orig_subject: "plans",
    subject: "roadmap",
    message_ids: [4, 5],
  });
  assert.deepEqual(names(store), ["plans", "roadmap"]);
});
