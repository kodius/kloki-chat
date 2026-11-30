import assert from "node:assert/strict";
import { test } from "node:test";

import { Presence, type UserPresence } from "./presence.ts";

const NOW = 1_764_230_400_000;
const ago = (seconds: number) => NOW / 1000 - seconds;

const setup = (init: {
  initial?: Record<string, UserPresence>;
  foreground?: () => boolean;
  ping?: () => Promise<Record<string, UserPresence>>;
}) => {
  const scheduled: (() => void)[] = [];
  const pings: boolean[] = [];
  const presence = new Presence({
    initial: init.initial,
    offlineThresholdSeconds: 140,
    pingIntervalMs: 60_000,
    isForeground: init.foreground ?? (() => true),
    ping: (newUserInput) => {
      pings.push(newUserInput);
      return (init.ping ?? (async () => ({})))();
    },
    timers: {
      set: (callback) => scheduled.push(callback),
      clear: () => {},
    },
  });
  const settle = () => new Promise((resolve) => setImmediate(resolve));
  return { presence, pings, scheduled, settle };
};

test("active, idle or offline by how long ago the user was seen", () => {
  const { presence } = setup({
    initial: {
      11: { active_timestamp: ago(30), idle_timestamp: ago(10) },
      12: { active_timestamp: ago(600), idle_timestamp: ago(100) },
      13: { active_timestamp: ago(600), idle_timestamp: ago(500) },
    },
  });
  assert.equal(presence.statusOf(11, NOW), "active");
  assert.equal(presence.statusOf(12, NOW), "idle");
  assert.equal(presence.statusOf(13, NOW), "offline");
  assert.equal(presence.statusOf(99, NOW), "offline");
  assert.equal(presence.lastActive(99), null);
});

test("pings at once, then every interval, taking the answer", async () => {
  const { presence, pings, scheduled, settle } = setup({
    ping: async () => ({
      11: { active_timestamp: ago(5), idle_timestamp: ago(5) },
    }),
  });
  presence.start();
  await settle();
  assert.deepEqual(pings, [true]);
  assert.equal(presence.statusOf(11, NOW), "active");
  assert.equal(presence.version, 1);
  scheduled.shift()?.();
  await settle();
  assert.deepEqual(pings, [true, false]);
});

test("no ping while the app is in the background, but the clock keeps going", async () => {
  let foreground = false;
  const { presence, pings, scheduled, settle } = setup({
    foreground: () => foreground,
  });
  presence.start();
  await settle();
  assert.deepEqual(pings, []);
  foreground = true;
  scheduled.shift()?.();
  await settle();
  assert.deepEqual(pings, [false]);
});

test("a failed ping is forgotten, and the next goes out", async () => {
  let fail = true;
  const { presence, pings, scheduled, settle } = setup({
    ping: async () => {
      if (fail) throw new Error("offline");
      return {};
    },
  });
  presence.start();
  await settle();
  fail = false;
  scheduled.shift()?.();
  await settle();
  assert.deepEqual(pings, [true, false]);
  assert.equal(presence.version, 1);
});

test("nothing after dispose", async () => {
  const { presence, pings, scheduled, settle } = setup({});
  presence.start();
  await settle();
  presence.dispose();
  scheduled.shift()?.();
  presence.wake();
  await settle();
  assert.deepEqual(pings, [true]);
});
