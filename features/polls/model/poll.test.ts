import assert from "node:assert/strict";
import { test } from "node:test";

import type { Submessage } from "../../../lib/zulip/types.ts";
import {
  newOptionSubmessage,
  pollFromSubmessages,
  voteSubmessage,
} from "./poll.ts";

const AUTHOR = 7;
let nextId = 1;
const sub = (senderId: number, content: unknown): Submessage => ({
  id: nextId++,
  message_id: 100,
  sender_id: senderId,
  msg_type: "widget",
  content: typeof content === "string" ? content : JSON.stringify(content),
});
const widget = (question: string, options: string[]) =>
  sub(AUTHOR, { widget_type: "poll", extra_data: { question, options } });
const vote = (userId: number, key: string, value: number) =>
  sub(userId, { type: "vote", key, vote: value });

const shape = (submessages: Submessage[]) => {
  const poll = pollFromSubmessages(submessages, AUTHOR);
  return (
    poll && {
      question: poll.question,
      options: poll.options.map((option) => [
        option.key,
        option.text,
        option.voterIds,
      ]),
    }
  );
};

test("not a poll: no submessages, or another widget", () => {
  assert.equal(pollFromSubmessages(undefined, AUTHOR), null);
  assert.equal(pollFromSubmessages([], AUTHOR), null);
  assert.equal(
    pollFromSubmessages([sub(AUTHOR, { widget_type: "todo" })], AUTHOR),
    null,
  );
  assert.equal(pollFromSubmessages([sub(AUTHOR, "not json")], AUTHOR), null);
});

test("as it starts", () => {
  assert.deepEqual(shape([widget("Ručak?", ["Pizza", "Sarma"])]), {
    question: "Ručak?",
    options: [
      ["canned,0", "Pizza", []],
      ["canned,1", "Sarma", []],
    ],
  });
});

test("votes are cast and taken back, each user once per option", () => {
  assert.deepEqual(
    shape([
      widget("Ručak?", ["Pizza", "Sarma"]),
      vote(11, "canned,0", 1),
      vote(12, "canned,0", 1),
      vote(11, "canned,0", 1),
      vote(11, "canned,1", 1),
      vote(12, "canned,0", -1),
      vote(12, "canned,1", -1),
      vote(12, "canned,9", 1),
    ])?.options,
    [
      ["canned,0", "Pizza", [11]],
      ["canned,1", "Sarma", [11]],
    ],
  );
});

test("an option added by a user is theirs by key, and can be voted for", () => {
  assert.deepEqual(
    shape([
      widget("Ručak?", ["Pizza"]),
      sub(11, { type: "new_option", idx: 1, option: "Burek" }),
      vote(12, "11,1", 1),
      // The same text again, from anyone, is not a new option.
      sub(12, { type: "new_option", idx: 1, option: "Burek" }),
      sub(12, { type: "new_option", idx: 5000, option: "Too far" }),
    ])?.options,
    [
      ["canned,0", "Pizza", []],
      ["11,1", "Burek", [12]],
    ],
  );
});

test("only the one who made the poll changes its question", () => {
  assert.equal(
    shape([
      widget("Ručak?", []),
      sub(11, { type: "question", question: "Hacked" }),
      sub(AUTHOR, { type: "question", question: "Večera?" }),
    ])?.question,
    "Večera?",
  );
});

test("what makes no sense is skipped", () => {
  assert.deepEqual(
    shape([
      widget("Ručak?", ["Pizza"]),
      sub(11, "{{{"),
      sub(11, { type: "vote", key: 5, vote: 1 }),
      sub(11, { type: "vote", key: "canned,0", vote: 7 }),
      sub(11, { type: "new_option", idx: "1", option: "x" }),
      sub(11, { type: "something_new" }),
    ])?.options,
    [["canned,0", "Pizza", []]],
  );
});

test("what this client sends", () => {
  assert.equal(
    voteSubmessage("canned,0", true),
    '{"type":"vote","key":"canned,0","vote":1}',
  );
  assert.equal(
    voteSubmessage("11,1", false),
    '{"type":"vote","key":"11,1","vote":-1}',
  );
  const poll = pollFromSubmessages(
    [
      widget("Ručak?", ["Pizza", "Sarma"]),
      sub(11, { type: "new_option", idx: 2, option: "Burek" }),
      sub(7, { type: "new_option", idx: 2, option: "Ćevapi" }),
    ],
    AUTHOR,
  )!;
  // Past the canned ones and past what this user has used.
  assert.equal(
    newOptionSubmessage(poll, 7, "Grah"),
    '{"type":"new_option","idx":3,"option":"Grah"}',
  );
  assert.equal(
    newOptionSubmessage(poll, 12, "Grah"),
    '{"type":"new_option","idx":2,"option":"Grah"}',
  );
});
