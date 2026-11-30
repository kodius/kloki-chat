import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  dmMessage,
  otherUser,
  selfUser,
  stream,
  streamMessage,
  thirdUser,
} from "../../../lib/test/example-data.ts";
import type { Message } from "../../../lib/zulip/types.ts";
import {
  channelNarrow,
  dmNarrow,
  topicNarrow,
  type Narrow,
} from "../helpers/narrow.ts";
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

describe("edits, moves and deletions", () => {
  const dev = stream({ name: "dev" });
  const other = stream({ name: "other" });

  const loaded = async (viewNarrow: Narrow, messages: Message[]) => {
    const view = new MessageListView({
      narrow: viewNarrow,
      selfUserId: self,
      getMessages: async () => ({
        messages,
        anchor: FAR,
        foundOldest: true,
        foundNewest: true,
      }),
    });
    await view.fetchInitial();
    return view;
  };
  const event = (fields: Record<string, unknown>) =>
    ({ id: 1, type: "update_message", ...fields }) as never;

  test("an edit replaces the content and says when", async () => {
    const [first, second] = [
      streamMessage(otherUser, dev, "plans"),
      streamMessage(otherUser, dev, "plans"),
    ];
    const view = await loaded(topicNarrow(dev.stream_id, "plans"), [
      first,
      second,
    ]);
    const version = view.version;
    view.handleUpdateMessage(
      event({
        message_id: second.id,
        message_ids: [second.id],
        rendered_content: "<p>Fixed</p>",
        edit_timestamp: 1_764_240_000,
        flags: ["mentioned"],
      }),
    );
    assert.equal(view.messages[1].content, "<p>Fixed</p>");
    assert.equal(view.messages[1].last_edit_timestamp, 1_764_240_000);
    assert.deepEqual(view.messages[1].flags, ["mentioned"]);
    // The other message is the same object: its row needn't draw again.
    assert.equal(view.messages[0], first);
    assert.equal(view.version, version + 1);
  });

  test("an event for messages not here changes nothing", async () => {
    const view = await loaded(topicNarrow(dev.stream_id, "plans"), [
      streamMessage(otherUser, dev, "plans"),
    ]);
    const version = view.version;
    view.handleUpdateMessage(
      event({ message_id: 1, message_ids: [1], rendered_content: "<p>x</p>" }),
    );
    view.handleDeleteMessage([1]);
    assert.equal(view.version, version);
  });

  test("messages moved to another topic leave the topic, and stay in the channel", async () => {
    const messages = [
      streamMessage(otherUser, dev, "plans"),
      streamMessage(otherUser, dev, "plans"),
    ];
    const move = event({
      message_id: messages[1].id,
      message_ids: [messages[1].id],
      stream_id: dev.stream_id,
      orig_subject: "plans",
      subject: "roadmap",
    });

    const inTopic = await loaded(topicNarrow(dev.stream_id, "plans"), messages);
    inTopic.handleUpdateMessage(move);
    assert.deepEqual(ids(inTopic.messages), [messages[0].id]);

    const inChannel = await loaded(channelNarrow(dev.stream_id), messages);
    inChannel.handleUpdateMessage(move);
    assert.deepEqual(
      inChannel.messages.map((message) => message.subject),
      ["plans", "roadmap"],
    );
  });

  test("messages moved to another channel leave the channel", async () => {
    const messages = [streamMessage(otherUser, dev, "plans")];
    const view = await loaded(channelNarrow(dev.stream_id), messages);
    view.handleUpdateMessage(
      event({
        message_id: messages[0].id,
        message_ids: [messages[0].id],
        stream_id: dev.stream_id,
        new_stream_id: other.stream_id,
        orig_subject: "plans",
      }),
    );
    assert.deepEqual(view.messages, []);
  });

  test("deleted messages leave the list", async () => {
    const messages = [
      dmMessage(otherUser, [selfUser]),
      dmMessage(otherUser, [selfUser]),
    ];
    const view = await loaded(narrow, messages);
    view.handleDeleteMessage([messages[0].id]);
    assert.deepEqual(ids(view.messages), [messages[1].id]);
  });
});

describe("reactions, poll events and a topic that moves", () => {
  const dev = stream({ name: "dev" });
  const open = async (viewNarrow: Narrow, messages: Message[]) => {
    const view = new MessageListView({
      narrow: viewNarrow,
      selfUserId: self,
      getMessages: async () => ({
        messages,
        anchor: FAR,
        foundOldest: true,
        foundNewest: true,
      }),
    });
    await view.fetchInitial();
    return view;
  };
  const reaction = (op: string, messageId: number, userId: number) =>
    ({
      id: 1,
      type: "reaction",
      op,
      message_id: messageId,
      user_id: userId,
      emoji_name: "+1",
      emoji_code: "1f44d",
      reaction_type: "unicode_emoji",
    }) as never;

  test("a reaction is added to its message, and taken off", async () => {
    const [first, second] = [
      dmMessage(otherUser, [selfUser]),
      dmMessage(otherUser, [selfUser]),
    ];
    const view = await open(narrow, [first, second]);
    view.handleReaction(reaction("add", second.id, 11));
    assert.equal(view.messages[1].reactions?.length, 1);
    assert.equal(view.messages[0], first);
    const version = view.version;
    // Twice the same, or for a message not here: nothing to tell anyone.
    view.handleReaction(reaction("add", second.id, 11));
    view.handleReaction(reaction("add", 1, 11));
    assert.equal(view.version, version);
    view.handleReaction(reaction("remove", second.id, 11));
    assert.deepEqual(view.messages[1].reactions, []);
  });

  test("a submessage is added to its message once", async () => {
    const message = dmMessage(otherUser, [selfUser]);
    const view = await open(narrow, [message]);
    const event = {
      id: 1,
      type: "submessage",
      submessage_id: 9,
      message_id: message.id,
      sender_id: 11,
      msg_type: "widget",
      content: '{"type":"vote","key":"canned,0","vote":1}',
    } as never;
    view.handleSubmessage(event);
    view.handleSubmessage(event);
    assert.deepEqual(
      view.messages[0].submessages?.map((submessage) => submessage.id),
      [9],
    );
  });

  test("a topic renamed while open says where it went", async () => {
    const message = streamMessage(otherUser, dev, "plans");
    const view = await open(topicNarrow(dev.stream_id, "Plans"), [message]);
    const move = (propagate: string) =>
      ({
        id: 1,
        type: "update_message",
        message_id: message.id,
        message_ids: [message.id],
        stream_id: dev.stream_id,
        orig_subject: "plans",
        subject: "roadmap",
        propagate_mode: propagate,
      }) as never;
    const one = await open(topicNarrow(dev.stream_id, "Plans"), [message]);
    one.handleUpdateMessage(move("change_one"));
    assert.equal(one.movedTo, null);

    view.handleUpdateMessage(move("change_all"));
    assert.equal(view.movedTo?.key, topicNarrow(dev.stream_id, "roadmap").key);
    assert.deepEqual(view.messages, []);
  });
});
