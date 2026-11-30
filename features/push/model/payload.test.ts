import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { dmNarrow, topicNarrow } from "../../messages/helpers/narrow.ts";
import {
  accountForPush,
  conversationTag,
  conversationTitle,
  parsePushData,
  type MessagePush,
} from "./payload.ts";

const REALM = "https://kodius.chat.kloki.app";

/** As Android gets it: flat, every value a string. */
const androidBase = {
  server: "chat.kloki.app",
  realm_id: "2",
  realm_url: REALM,
  realm_name: "Kodius",
  user_id: "7",
};
const androidMessage = {
  ...androidBase,
  event: "message",
  zulip_message_id: "5001",
  sender_id: "11",
  sender_email: "ana@kodius.com",
  sender_full_name: "Ana Anić",
  sender_avatar_url: `${REALM}/avatar/11`,
  content: "Idemo na ručak?",
  time: "1764230400",
};

describe("Android data", () => {
  test("a message in a channel", () => {
    assert.deepEqual(
      parsePushData({
        ...androidMessage,
        recipient_type: "stream",
        stream: "dev",
        stream_id: "5",
        topic: "Plans",
      }),
      {
        kind: "message",
        realmUrl: REALM,
        userId: 7,
        messageId: 5001,
        senderId: 11,
        senderFullName: "Ana Anić",
        senderAvatarUrl: `${REALM}/avatar/11`,
        narrow: topicNarrow(5, "Plans"),
        channelName: "dev",
        content: "Idemo na ručak?",
        time: 1_764_230_400_000,
      },
    );
  });

  test("a 1:1 DM is the sender and the user", () => {
    const push = parsePushData({
      ...androidMessage,
      recipient_type: "private",
    });
    assert.equal(
      push?.kind === "message" && push.narrow.key,
      dmNarrow([11], 7).key,
    );
  });

  test("a group DM names everyone", () => {
    const push = parsePushData({
      ...androidMessage,
      recipient_type: "private",
      pm_users: "7,11,12",
    });
    assert.equal(
      push?.kind === "message" && push.narrow.key,
      dmNarrow([11, 12], 7).key,
    );
  });

  test("messages read elsewhere", () => {
    assert.deepEqual(
      parsePushData({
        ...androidBase,
        event: "remove",
        zulip_message_ids: "5001,5002",
      }),
      { kind: "remove", realmUrl: REALM, userId: 7, messageIds: [5001, 5002] },
    );
  });

  test("the realm under its older name", () => {
    const { realm_url: _unused, ...rest } = androidMessage;
    assert.equal(parsePushData({ ...rest, realm_uri: REALM })?.realmUrl, REALM);
  });
});

describe("iOS data", () => {
  test("under `zulip`, with numbers, and no event for a message", () => {
    const push = parsePushData({
      aps: { alert: { title: "Ana Anić", body: "Idemo na ručak?" } },
      zulip: {
        realm_url: REALM,
        user_id: 7,
        sender_id: 11,
        recipient_type: "stream",
        stream: "dev",
        stream_id: 5,
        topic: "Plans",
        message_ids: [5001],
      },
    });
    assert.equal(push?.kind, "message");
    assert.equal(push?.kind === "message" && push.messageId, 5001);
    assert.equal(
      push?.kind === "message" && push.narrow.key,
      topicNarrow(5, "plans").key,
    );
  });

  test("`zulip` as a JSON string", () => {
    const push = parsePushData({
      zulip: JSON.stringify({
        realm_url: REALM,
        user_id: 7,
        event: "remove",
        zulip_message_ids: "5001",
      }),
    });
    assert.deepEqual(push, {
      kind: "remove",
      realmUrl: REALM,
      userId: 7,
      messageIds: [5001],
    });
  });
});

describe("what isn't a push from the chat", () => {
  const cases: [string, Record<string, unknown> | null][] = [
    ["nothing", null],
    ["no realm", { ...androidMessage, realm_url: undefined }],
    ["no user", { ...androidMessage, user_id: "x" }],
    ["an event not known", { ...androidMessage, event: "test" }],
    ["no message id", { ...androidMessage, zulip_message_id: "" }],
    ["a channel without a topic", { ...androidMessage, stream_id: "5" }],
    ["a bad list of people", { ...androidMessage, pm_users: "7,x" }],
    [
      "a bad list of messages",
      { ...androidBase, event: "remove", zulip_message_ids: "a" },
    ],
  ];
  for (const [name, data] of cases) {
    test(name, () => assert.equal(parsePushData(data), null));
  }
});

test("the account a push is for", () => {
  const accounts = [
    { id: 1, realmUrl: "https://other.chat.kloki.app", userId: 7 },
    { id: 2, realmUrl: `${REALM}/`, userId: 7 },
    { id: 3, realmUrl: REALM, userId: 8 },
  ];
  assert.equal(accountForPush({ realmUrl: REALM, userId: 7 }, accounts)?.id, 2);
  assert.equal(accountForPush({ realmUrl: REALM, userId: 9 }, accounts), null);
});

test("one tag and one title per conversation", () => {
  const inTopic = parsePushData({
    ...androidMessage,
    stream: "dev",
    stream_id: "5",
    topic: "Plans",
  }) as MessagePush;
  const again = parsePushData({
    ...androidMessage,
    zulip_message_id: "5002",
    stream: "dev",
    stream_id: "5",
    topic: "plans",
  }) as MessagePush;
  const dm = parsePushData(androidMessage) as MessagePush;
  assert.equal(conversationTag(inTopic), conversationTag(again));
  assert.notEqual(conversationTag(inTopic), conversationTag(dm));
  assert.equal(conversationTitle(inTopic), "#dev > Plans");
  assert.equal(conversationTitle(dm), "Ana Anić");
});
