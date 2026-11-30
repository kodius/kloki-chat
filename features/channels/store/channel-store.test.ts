import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  snapshot,
  stream,
  subscription,
} from "../../../lib/test/example-data.ts";
import { TOPIC_VISIBILITY } from "../../../lib/zulip/types.ts";
import { groupSubscriptions } from "../helpers/sort-subscriptions.ts";
import { ChannelStore } from "./channel-store.ts";

const event = (fields: Record<string, unknown>) =>
  ({ id: 1, ...fields }) as never;

describe("initial data", () => {
  test("subscribed and other channels", () => {
    const mine = subscription({ name: "dev" });
    const other = stream({ name: "random" });
    const left = subscription({ name: "old" });
    const store = new ChannelStore(
      snapshot({
        subscriptions: [mine],
        never_subscribed: [other],
        unsubscribed: [left],
      }),
    );
    assert.deepEqual([...store.subscriptions.keys()], [mine.stream_id]);
    assert.equal(store.streams.size, 3);
    assert.equal(store.streams.get(mine.stream_id), mine);
  });
});

describe("subscription events", () => {
  test("add, then remove", () => {
    const channel = stream({ name: "dev" });
    const store = new ChannelStore(snapshot({ never_subscribed: [channel] }));
    store.handleSubscriptionEvent(
      event({
        type: "subscription",
        op: "add",
        subscriptions: [subscription(channel)],
      }),
    );
    assert.equal(store.subscriptions.has(channel.stream_id), true);

    store.handleSubscriptionEvent(
      event({
        type: "subscription",
        op: "remove",
        subscriptions: [{ stream_id: channel.stream_id, name: "dev" }],
      }),
    );
    assert.equal(store.subscriptions.has(channel.stream_id), false);
    // Still a channel of the realm, without the subscription's fields.
    assert.equal(store.streams.get(channel.stream_id)?.name, "dev");
    assert.equal("color" in store.streams.get(channel.stream_id)!, false);
  });

  test("update a property, with a new object", () => {
    const mine = subscription();
    const store = new ChannelStore(snapshot({ subscriptions: [mine] }));
    store.handleSubscriptionEvent(
      event({
        type: "subscription",
        op: "update",
        stream_id: mine.stream_id,
        property: "is_muted",
        value: true,
      }),
    );
    const updated = store.subscriptions.get(mine.stream_id);
    assert.equal(updated?.is_muted, true);
    assert.notEqual(updated, mine);
    assert.equal(store.streams.get(mine.stream_id), updated);
  });

  test("`in_home_view` is `is_muted` inverted", () => {
    const mine = subscription();
    const store = new ChannelStore(snapshot({ subscriptions: [mine] }));
    store.handleSubscriptionEvent(
      event({
        type: "subscription",
        op: "update",
        stream_id: mine.stream_id,
        property: "in_home_view",
        value: false,
      }),
    );
    assert.equal(store.subscriptions.get(mine.stream_id)?.is_muted, true);
  });

  test("skip a property this app doesn't keep", () => {
    const mine = subscription();
    const store = new ChannelStore(snapshot({ subscriptions: [mine] }));
    store.handleSubscriptionEvent(
      event({
        type: "subscription",
        op: "update",
        stream_id: mine.stream_id,
        property: "push_notifications",
        value: true,
      }),
    );
    assert.equal(store.subscriptions.get(mine.stream_id), mine);
  });
});

describe("stream events", () => {
  test("create, rename, delete", () => {
    const store = new ChannelStore(snapshot());
    const channel = stream({ name: "new" });
    store.handleStreamEvent(
      event({ type: "stream", op: "create", streams: [channel] }),
    );
    assert.equal(store.streams.get(channel.stream_id)?.name, "new");

    store.handleStreamEvent(
      event({
        type: "stream",
        op: "update",
        stream_id: channel.stream_id,
        property: "name",
        value: "renamed",
      }),
    );
    assert.equal(store.streams.get(channel.stream_id)?.name, "renamed");

    store.handleStreamEvent(
      event({ type: "stream", op: "delete", stream_ids: [channel.stream_id] }),
    );
    assert.equal(store.streams.has(channel.stream_id), false);
  });

  test("renaming a subscribed channel renames the subscription", () => {
    const mine = subscription({ name: "dev" });
    const store = new ChannelStore(snapshot({ subscriptions: [mine] }));
    store.handleStreamEvent(
      event({
        type: "stream",
        op: "update",
        stream_id: mine.stream_id,
        property: "name",
        value: "engineering",
      }),
    );
    assert.equal(store.subscriptions.get(mine.stream_id)?.name, "engineering");
    assert.equal(store.subscriptions.get(mine.stream_id)?.color, mine.color);
  });

  test("deleting a subscribed channel drops the subscription", () => {
    const mine = subscription();
    const store = new ChannelStore(snapshot({ subscriptions: [mine] }));
    store.handleStreamEvent(
      event({ type: "stream", op: "delete", streams: [mine] }),
    );
    assert.equal(store.subscriptions.size, 0);
  });
});

describe("topic visibility", () => {
  const setup = (isMuted: boolean) => {
    const mine = subscription({ is_muted: isMuted });
    const store = new ChannelStore(
      snapshot({
        subscriptions: [mine],
        user_topics: [
          {
            stream_id: mine.stream_id,
            topic_name: "Noise",
            visibility_policy: TOPIC_VISIBILITY.muted,
          },
          {
            stream_id: mine.stream_id,
            topic_name: "important",
            visibility_policy: TOPIC_VISIBILITY.unmuted,
          },
        ],
      }),
    );
    return { store, id: mine.stream_id };
  };

  test("in a channel that isn't muted", () => {
    const { store, id } = setup(false);
    assert.equal(store.isTopicVisible(id, "plain"), true);
    assert.equal(store.isTopicVisible(id, "noise"), false);
    assert.equal(store.isTopicVisibleInChannel(id, "NOISE"), false);
    assert.equal(store.isTopicVisibleInChannel(id, "plain"), true);
  });

  test("in a muted channel only unmuted topics show elsewhere", () => {
    const { store, id } = setup(true);
    assert.equal(store.isTopicVisible(id, "plain"), false);
    assert.equal(store.isTopicVisible(id, "important"), true);
    assert.equal(store.isTopicVisibleInChannel(id, "plain"), true);
  });

  test("a channel the user isn't in counts as muted", () => {
    const store = new ChannelStore(snapshot());
    assert.equal(store.isTopicVisible(999, "plain"), false);
  });

  test("an event sets and clears a policy", () => {
    const { store, id } = setup(false);
    const userTopic = (topic: string, policy: number) =>
      store.handleUserTopicEvent(
        event({
          type: "user_topic",
          stream_id: id,
          topic_name: topic,
          visibility_policy: policy,
        }),
      );
    userTopic("plain", TOPIC_VISIBILITY.muted);
    assert.equal(store.isTopicVisibleInChannel(id, "plain"), false);
    userTopic("PLAIN", TOPIC_VISIBILITY.none);
    assert.equal(store.isTopicVisibleInChannel(id, "plain"), true);
    // A policy from a newer server is as good as none.
    userTopic("noise", 99);
    assert.equal(store.isTopicVisibleInChannel(id, "noise"), true);
  });
});

describe("groupSubscriptions", () => {
  test("pinned apart, each by name with muted last, archived left out", () => {
    const { pinned, other } = groupSubscriptions([
      subscription({ name: "zebra" }),
      subscription({ name: "Alpha", is_muted: true }),
      subscription({ name: "beta" }),
      subscription({ name: "pin b", pin_to_top: true }),
      subscription({ name: "Pin A", pin_to_top: true }),
      subscription({ name: "gone", is_archived: true }),
    ]);
    assert.deepEqual(
      pinned.map((s) => s.name),
      ["Pin A", "pin b"],
    );
    assert.deepEqual(
      other.map((s) => s.name),
      ["beta", "zebra", "Alpha"],
    );
  });
});
