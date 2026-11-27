import assert from "node:assert/strict";
import { mock, test } from "node:test";

import { ReadMarker } from "./read-marker.ts";

const settle = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

test("one request for everything seen within the delay", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const calls: number[][] = [];
    const marker = new ReadMarker(async (ids) => void calls.push(ids));
    marker.seen([3, 1]);
    marker.seen([2, 3]);
    mock.timers.tick(499);
    assert.deepEqual(calls, []);
    mock.timers.tick(1);
    await settle();
    assert.deepEqual(calls, [[1, 2, 3]]);
  } finally {
    mock.timers.reset();
  }
});

test("a message is sent once", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const calls: number[][] = [];
    const marker = new ReadMarker(async (ids) => void calls.push(ids));
    marker.seen([1, 2]);
    mock.timers.tick(500);
    await settle();
    marker.seen([2, 3]);
    mock.timers.tick(500);
    await settle();
    assert.deepEqual(calls, [[1, 2], [3]]);
  } finally {
    mock.timers.reset();
  }
});

test("a failed batch goes out again with the next", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const calls: number[][] = [];
    let fail = true;
    const marker = new ReadMarker(async (ids) => {
      calls.push(ids);
      if (fail) throw new Error("offline");
    });
    marker.seen([1]);
    mock.timers.tick(500);
    await settle();
    fail = false;
    marker.seen([2]);
    mock.timers.tick(500);
    await settle();
    assert.deepEqual(calls, [[1], [1, 2]]);
  } finally {
    mock.timers.reset();
  }
});

test("dispose sends what is pending", async () => {
  const calls: number[][] = [];
  const marker = new ReadMarker(async (ids) => void calls.push(ids));
  marker.seen([5]);
  marker.dispose();
  await settle();
  assert.deepEqual(calls, [[5]]);
  marker.seen([6]);
  await settle();
  assert.equal(calls.length, 1);
});
