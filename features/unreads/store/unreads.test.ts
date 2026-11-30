import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  dmMessage,
  otherUser,
  selfUser,
  snapshot,
  streamMessage,
  subscription,
  thirdUser,
  unreadMsgs,
} from "../../../lib/test/example-data.ts";
import {
  TOPIC_VISIBILITY,
  type UnreadMessagesSnapshot,
} from "../../../lib/zulip/types.ts";
import { ChannelStore } from "../../channels/store/channel-store.ts";
import { dmNarrow, topicNarrow } from "../../messages/helpers/narrow.ts";
import { Unreads } from "./unreads.ts";

const self = selfUser.user_id;
const dev = subscription({ name: "dev" });
const quiet = subscription({ name: "quiet", is_muted: true });

const setup = (initial: Partial<UnreadMessagesSnapshot> = {}) => {
  const channels = new ChannelStore(
    snapshot({
      subscriptions: [dev, quiet],
      user_topics: [
        {
          stream_id: dev.stream_id,
          topic_name: "noise",
          visibility_policy: TOPIC_VISIBILITY.muted,
        },
        {
          stream_id: quiet.stream_id,
          topic_name: "followed",
          visibility_policy: TOPIC_VISIBILITY.followed,
        },
      ],
    }),
  );
  return new Unreads({
    initial: unreadMsgs(initial),
    selfUserId: self,
    channels,
  });
};

const event = (fields: Record<string, unknown>) =>
  ({ id: 1, ...fields }) as never;

const key = {
  topic: (channelId: number, topic: string) =>
    topicNarrow(channelId, topic).key,
  dm: (...ids: number[]) => dmNarrow(ids, self).key,
};

describe("initial data", () => {
  test("topics, 1:1 and group DMs", () => {
    const unreads = setup({
      streams: [
        {
          stream_id: dev.stream_id,
          topic: "Plans",
          unread_message_ids: [1, 2],
        },
        // The same topic in another case, as an old server may send it.
        { stream_id: dev.stream_id, topic: "plans", unread_message_ids: [3] },
      ],
      pms: [{ other_user_id: 11, unread_message_ids: [4] }],
      huddles: [{ user_ids_string: "7,11,12", unread_message_ids: [5, 6] }],
      mentions: [2],
    });
    assert.equal(unreads.countInNarrow(key.topic(dev.stream_id, "PLANS")), 3);
    assert.equal(unreads.countInNarrow(key.dm(11)), 1);
    assert.equal(unreads.countInNarrow(key.dm(11, 12)), 2);
    assert.equal(unreads.countInDms(), 3);
    assert.equal(
      unreads.hasMentionInNarrow(key.topic(dev.stream_id, "plans")),
      true,
    );
    assert.equal(unreads.hasMentionInNarrow(key.dm(11)), false);
  });

  test("unknown rather than read when old unreads are missing", () => {
    assert.equal(setup().isUnread(5), false);
    assert.equal(setup({ old_unreads_missing: true }).isUnread(5), null);
  });
});

describe("counts in a channel", () => {
  test("muted topics count nowhere", () => {
    const unreads = setup({
      streams: [
        { stream_id: dev.stream_id, topic: "plans", unread_message_ids: [1] },
        {
          stream_id: dev.stream_id,
          topic: "noise",
          unread_message_ids: [2, 3],
        },
      ],
    });
    assert.equal(unreads.countInChannel(dev.stream_id), 1);
    assert.equal(unreads.countInChannelNarrow(dev.stream_id), 1);
  });

  test("a muted channel counts only what was unmuted, except inside it", () => {
    const unreads = setup({
      streams: [
        {
          stream_id: quiet.stream_id,
          topic: "any",
          unread_message_ids: [1, 2],
        },
        {
          stream_id: quiet.stream_id,
          topic: "followed",
          unread_message_ids: [3],
        },
      ],
    });
    assert.equal(unreads.countInChannel(quiet.stream_id), 1);
    assert.equal(unreads.countInChannelNarrow(quiet.stream_id), 3);
  });
});

describe("message event", () => {
  test("an unread message counts; a read one doesn't", () => {
    const unreads = setup();
    unreads.handleMessage(streamMessage(otherUser, dev, "plans"));
    unreads.handleMessage(
      streamMessage(selfUser, dev, "plans", { flags: ["read"] }),
    );
    unreads.handleMessage(dmMessage(otherUser, [selfUser, thirdUser]));
    assert.equal(unreads.countInNarrow(key.topic(dev.stream_id, "plans")), 1);
    assert.equal(unreads.countInNarrow(key.dm(11, 12)), 1);
  });

  test("a mention is kept", () => {
    const unreads = setup();
    const message = streamMessage(otherUser, dev, "plans", {
      flags: ["mentioned"],
    });
    unreads.handleMessage(message);
    assert.equal(unreads.mentions.has(message.id), true);
  });
});

describe("update_message_flags", () => {
  const initial = {
    streams: [
      { stream_id: dev.stream_id, topic: "plans", unread_message_ids: [1, 2] },
    ],
    pms: [{ other_user_id: 11, unread_message_ids: [3] }],
    mentions: [1],
  };

  test("marking read takes messages out", () => {
    const unreads = setup(initial);
    unreads.handleUpdateMessageFlagsEvent(
      event({ op: "add", flag: "read", messages: [1, 3, 99], all: false }),
    );
    assert.equal(unreads.countInNarrow(key.topic(dev.stream_id, "plans")), 1);
    assert.equal(unreads.countInNarrow(key.dm(11)), 0);
    assert.equal(unreads.mentions.size, 0);
    assert.equal(unreads.isUnread(1), false);
  });

  test("marking all read empties it, and nothing old is missing", () => {
    const unreads = setup({ ...initial, old_unreads_missing: true });
    unreads.handleUpdateMessageFlagsEvent(
      event({ op: "add", flag: "read", messages: [], all: true }),
    );
    assert.equal(unreads.countInChannel(dev.stream_id), 0);
    assert.equal(unreads.countInDms(), 0);
    assert.equal(unreads.isUnread(1), false);
  });

  test("marking unread puts messages back where the event says", () => {
    const unreads = setup();
    unreads.handleUpdateMessageFlagsEvent(
      event({
        op: "remove",
        flag: "read",
        messages: [10, 11, 12],
        message_details: {
          10: {
            type: "stream",
            stream_id: dev.stream_id,
            topic: "plans",
            mentioned: true,
          },
          11: { type: "private", user_ids: [11] },
          // 12 has no detail: skipped.
        },
      }),
    );
    assert.equal(unreads.countInNarrow(key.topic(dev.stream_id, "plans")), 1);
    assert.equal(unreads.countInNarrow(key.dm(11)), 1);
    assert.equal(unreads.mentions.has(10), true);
    assert.equal(unreads.isUnread(12), false);
  });

  test("another flag changes nothing", () => {
    const unreads = setup(initial);
    unreads.handleUpdateMessageFlagsEvent(
      event({ op: "add", flag: "starred", messages: [1], all: false }),
    );
    assert.equal(unreads.countInNarrow(key.topic(dev.stream_id, "plans")), 2);
  });
});

describe("delete_message", () => {
  test("deleted messages aren't unread", () => {
    const unreads = setup({
      streams: [
        {
          stream_id: dev.stream_id,
          topic: "plans",
          unread_message_ids: [1, 2],
        },
      ],
      mentions: [2],
    });
    unreads.handleDeleteMessageEvent(event({ message_ids: [2] }));
    unreads.handleDeleteMessageEvent(event({ message_id: 1 }));
    assert.equal(unreads.countInChannel(dev.stream_id), 0);
    assert.equal(unreads.mentions.size, 0);
  });
});

describe("update_message", () => {
  const initial = {
    streams: [
      {
        stream_id: dev.stream_id,
        topic: "plans",
        unread_message_ids: [1, 2, 3],
      },
    ],
    mentions: [2],
  };
  const from = key.topic(dev.stream_id, "plans");

  test("a move to another topic takes the unreads along", () => {
    const unreads = setup(initial);
    unreads.handleUpdateMessageEvent(
      event({
        message_id: 2,
        message_ids: [2, 3],
        stream_id: dev.stream_id,
        orig_subject: "plans",
        subject: "roadmap",
      }),
    );
    assert.equal(unreads.countInNarrow(from), 1);
    assert.equal(unreads.countInNarrow(key.topic(dev.stream_id, "roadmap")), 2);
    assert.equal(
      unreads.hasMentionInNarrow(key.topic(dev.stream_id, "roadmap")),
      true,
    );
  });

  test("a move to another channel keeps the topic", () => {
    const unreads = setup(initial);
    unreads.handleUpdateMessageEvent(
      event({
        message_id: 1,
        message_ids: [1, 2, 3],
        stream_id: dev.stream_id,
        new_stream_id: quiet.stream_id,
        orig_subject: "plans",
      }),
    );
    assert.equal(unreads.countInNarrow(from), 0);
    assert.equal(unreads.countInNarrow(key.topic(quiet.stream_id, "plans")), 3);
  });

  test("a move to a channel the user isn't in reads them", () => {
    const unreads = setup(initial);
    unreads.handleUpdateMessageEvent(
      event({
        message_id: 1,
        message_ids: [1, 2, 3],
        stream_id: dev.stream_id,
        new_stream_id: 999,
        orig_subject: "plans",
      }),
    );
    assert.equal(unreads.countInNarrow(from), 0);
    assert.equal(unreads.isUnread(2), false);
    assert.equal(unreads.mentions.size, 0);
  });

  test("an edit adds or takes away a mention of an unread message", () => {
    const unreads = setup(initial);
    unreads.handleUpdateMessageEvent(
      event({ message_id: 1, flags: ["mentioned"], stream_id: dev.stream_id }),
    );
    assert.equal(unreads.mentions.has(1), true);
    unreads.handleUpdateMessageEvent(
      event({ message_id: 2, flags: [], stream_id: dev.stream_id }),
    );
    assert.equal(unreads.mentions.has(2), false);
    // Nothing moved.
    assert.equal(unreads.countInNarrow(from), 3);
  });
});
