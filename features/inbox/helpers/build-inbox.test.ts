import assert from "node:assert/strict";
import { test } from "node:test";

import {
  selfUser,
  snapshot,
  subscription,
  unreadMsgs,
} from "../../../lib/test/example-data.ts";
import { TOPIC_VISIBILITY } from "../../../lib/zulip/types.ts";
import { ChannelStore } from "../../channels/store/channel-store.ts";
import { Unreads } from "../../unreads/store/unreads.ts";
import { buildInbox } from "./build-inbox.ts";

const dev = subscription({ name: "dev" });
const alpha = subscription({ name: "Alpha" });
const pinned = subscription({ name: "zzz pinned", pin_to_top: true });
const quiet = subscription({ name: "quiet", is_muted: true });

const inbox = (
  streams: { stream_id: number; topic: string; unread_message_ids: number[] }[],
  rest: Parameters<typeof unreadMsgs>[0] = {},
) => {
  const channels = new ChannelStore(
    snapshot({
      subscriptions: [dev, alpha, pinned, quiet],
      user_topics: [
        {
          stream_id: dev.stream_id,
          topic_name: "noise",
          visibility_policy: TOPIC_VISIBILITY.muted,
        },
      ],
    }),
  );
  const unreads = new Unreads({
    initial: unreadMsgs({ streams, ...rest }),
    selfUserId: selfUser.user_id,
    channels,
  });
  return buildInbox(unreads.unreadConversations(), channels);
};

test("DMs, the newest unread first", () => {
  const { dms } = inbox([], {
    pms: [{ other_user_id: 11, unread_message_ids: [1, 2] }],
    huddles: [{ user_ids_string: "7,11,12", unread_message_ids: [9] }],
    mentions: [2],
  });
  assert.deepEqual(
    dms.map((dm) => [dm.narrow.allRecipientIds, dm.count, dm.hasMention]),
    [
      [[7, 11, 12], 1, false],
      [[7, 11], 2, true],
    ],
  );
});

test("channels pinned first then by name, topics newest first", () => {
  const { channels } = inbox(
    [
      { stream_id: dev.stream_id, topic: "old", unread_message_ids: [1, 2] },
      { stream_id: dev.stream_id, topic: "new", unread_message_ids: [8] },
      { stream_id: alpha.stream_id, topic: "a", unread_message_ids: [3] },
      { stream_id: pinned.stream_id, topic: "p", unread_message_ids: [4] },
    ],
    { mentions: [8] },
  );
  assert.deepEqual(
    channels.map((channel) => [channel.subscription.name, channel.count]),
    [
      ["zzz pinned", 1],
      ["Alpha", 1],
      ["dev", 3],
    ],
  );
  const devSection = channels[2];
  assert.equal(devSection.hasMention, true);
  assert.deepEqual(
    devSection.topics.map((topic) => [topic.narrow.topic, topic.count]),
    [
      ["new", 1],
      ["old", 2],
    ],
  );
});

test("nothing muted, and nothing from a channel the user left", () => {
  const { channels } = inbox([
    { stream_id: dev.stream_id, topic: "noise", unread_message_ids: [1] },
    { stream_id: quiet.stream_id, topic: "any", unread_message_ids: [2] },
    { stream_id: 999, topic: "gone", unread_message_ids: [3] },
  ]);
  assert.deepEqual(channels, []);
});
