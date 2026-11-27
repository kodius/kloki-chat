import assert from "node:assert/strict";
import { mock, test } from "node:test";

import { BackoffMachine } from "./backoff.ts";

const elapsed = async (wait: Promise<void>, ms: number) => {
  let done = false;
  void wait.then(() => (done = true));
  mock.timers.tick(ms);
  await Promise.resolve();
  await Promise.resolve();
  return done;
};

test("grow the bound exponentially up to the cap", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const backoff = new BackoffMachine({ random: () => 1 });
    const bounds = [100, 200, 400, 800, 1600, 3200, 6400, 10_000, 10_000];
    for (const bound of bounds) {
      const wait = backoff.wait();
      assert.equal(await elapsed(wait, bound - 1), false, `before ${bound}`);
      assert.equal(await elapsed(wait, 1), true, `at ${bound}`);
    }
    assert.equal(backoff.waitsCompleted, bounds.length);
  } finally {
    mock.timers.reset();
  }
});

test("jitter down from the bound", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const backoff = new BackoffMachine({ random: () => 0.25 });
    assert.equal(await elapsed(backoff.wait(), 25), true);
  } finally {
    mock.timers.reset();
  }
});

test("end early on abort, and still grow", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const backoff = new BackoffMachine({ random: () => 1 });
    const abort = new AbortController();
    const wait = backoff.wait(abort.signal);
    abort.abort();
    assert.equal(await elapsed(wait, 0), true);
    const next = backoff.wait();
    assert.equal(await elapsed(next, 199), false);
    assert.equal(await elapsed(next, 1), true);
  } finally {
    mock.timers.reset();
  }
});
