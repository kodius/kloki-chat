import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { dmNarrow, topicNarrow } from "../../messages/helpers/narrow.ts";
import { TypingNotifier, TypingStatus } from "./typing-status.ts";

/** Timers that fire when the test moves the clock. */
const fakeTimers = () => {
  let now = 0;
  let nextId = 1;
  const pending = new Map<number, { at: number; callback: () => void }>();
  return {
    now: () => now,
    timers: {
      set: (callback: () => void, ms: number) => {
        pending.set(nextId, { at: now + ms, callback });
        return nextId++;
      },
      clear: (handle: unknown) => void pending.delete(handle as number),
    },
    advance: (ms: number) => {
      const end = now + ms;
      for (;;) {
        const due = [...pending.entries()]
          .filter(([, timer]) => timer.at <= end)
          .sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        pending.delete(due[0]);
        now = due[1].at;
        due[1].callback();
      }
      now = end;
    },
  };
};

const SELF = 7;
const dm = dmNarrow([11], SELF);
const topic = topicNarrow(5, "Plans");

const typing = (fields: Record<string, unknown>) =>
  ({ id: 1, type: "typing", ...fields }) as never;
const inDm = (op: string, userId: number) =>
  typing({
    op,
    message_type: "direct",
    sender: { user_id: userId },
    recipients: [{ user_id: SELF }, { user_id: userId }],
  });
const inTopic = (op: string, userId: number) =>
  typing({
    op,
    message_type: "stream",
    sender: { user_id: userId },
    stream_id: 5,
    topic: "plans",
  });

describe("TypingStatus", () => {
  const setup = () => {
    const clock = fakeTimers();
    const status = new TypingStatus({
      selfUserId: SELF,
      expiryMs: 15_000,
      timers: clock.timers,
    });
    return { status, clock };
  };

  test("start and stop, in a DM and in a topic", () => {
    const { status } = setup();
    status.handleTypingEvent(inDm("start", 11));
    status.handleTypingEvent(inTopic("start", 12));
    assert.deepEqual(status.typistsIn(dm.key), [11]);
    // The topic's name in another case is the same topic.
    assert.deepEqual(status.typistsIn(topic.key), [12]);
    status.handleTypingEvent(inDm("stop", 11));
    assert.deepEqual(status.typistsIn(dm.key), []);
  });

  test("forgotten when not renewed; a renewal starts the wait again", () => {
    const { status, clock } = setup();
    status.handleTypingEvent(inDm("start", 11));
    clock.advance(10_000);
    status.handleTypingEvent(inDm("start", 11));
    clock.advance(10_000);
    assert.deepEqual(status.typistsIn(dm.key), [11]);
    clock.advance(5_000);
    assert.deepEqual(status.typistsIn(dm.key), []);
  });

  test("notify when someone starts or stops, not on a renewal", () => {
    const { status } = setup();
    status.handleTypingEvent(inDm("start", 11));
    status.handleTypingEvent(inDm("start", 11));
    assert.equal(status.version, 1);
    status.handleTypingEvent(inDm("stop", 11));
    status.handleTypingEvent(inDm("stop", 11));
    assert.equal(status.version, 2);
  });

  test("the self user typing elsewhere is not shown", () => {
    const { status } = setup();
    status.handleTypingEvent(inDm("start", SELF));
    assert.equal(status.version, 0);
  });
});

describe("TypingNotifier", () => {
  const setup = () => {
    const clock = fakeTimers();
    const sent: string[] = [];
    const notifier = new TypingNotifier({
      send: (narrow, op) => sent.push(`${op} ${narrow.key}`),
      startedWaitMs: 10_000,
      stoppedWaitMs: 5_000,
      timers: clock.timers,
      now: clock.now,
    });
    return { notifier, clock, sent };
  };

  test("one start for a burst of keys, a stop after a pause", () => {
    const { notifier, clock, sent } = setup();
    notifier.keystroke(dm);
    clock.advance(1_000);
    notifier.keystroke(dm);
    clock.advance(4_000);
    assert.deepEqual(sent, [`start ${dm.key}`]);
    clock.advance(1_000);
    assert.deepEqual(sent, [`start ${dm.key}`, `stop ${dm.key}`]);
  });

  test("start again every wait period while typing goes on", () => {
    const { notifier, clock, sent } = setup();
    for (let second = 0; second <= 21; second++) {
      notifier.keystroke(dm);
      clock.advance(1_000);
    }
    assert.deepEqual(sent, [
      `start ${dm.key}`,
      `start ${dm.key}`,
      `start ${dm.key}`,
    ]);
  });

  test("stop at once when composing ends, and only once", () => {
    const { notifier, clock, sent } = setup();
    notifier.keystroke(dm);
    notifier.stoppedComposing();
    notifier.stoppedComposing();
    clock.advance(60_000);
    assert.deepEqual(sent, [`start ${dm.key}`, `stop ${dm.key}`]);
  });

  test("typing somewhere else stops the first place", () => {
    const { notifier, sent } = setup();
    notifier.keystroke(dm);
    notifier.keystroke(topic);
    assert.deepEqual(sent, [
      `start ${dm.key}`,
      `stop ${dm.key}`,
      `start ${topic.key}`,
    ]);
  });
});
