import assert from "node:assert/strict";
import { test } from "node:test";

import { EmojiStore } from "./emoji-store.ts";

const realmEmoji = (id: string, name: string, deactivated = false) => ({
  id,
  name,
  source_url: `/emoji/${id}.png`,
  deactivated,
});

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

test("the realm's own at once, Unicode's after one fetch", async () => {
  let fetches = 0;
  const store = new EmojiStore({
    snapshot: {
      realm_emoji: {
        "1": realmEmoji("1", "kloki"),
        "2": realmEmoji("2", "old", true),
      },
    },
    fetchData: async () => {
      fetches++;
      return { "1f600": ["grinning"] };
    },
  });
  assert.deepEqual(
    store.candidates().map((candidate) => candidate.name),
    ["kloki", "zulip"],
  );
  store.ensureLoaded();
  store.ensureLoaded();
  await tick();
  store.ensureLoaded();
  assert.equal(fetches, 1);
  assert.equal(store.version, 1);
  assert.deepEqual(
    store.candidates().map((candidate) => candidate.name),
    ["kloki", "zulip", "grinning"],
  );
});

test("a failed fetch is tried again the next time", async () => {
  let fetches = 0;
  const store = new EmojiStore({
    snapshot: {},
    fetchData: async () => {
      fetches++;
      throw new Error("offline");
    },
  });
  store.ensureLoaded();
  await tick();
  store.ensureLoaded();
  await tick();
  assert.equal(fetches, 2);
});

test("an event replaces the realm's emoji", () => {
  const store = new EmojiStore({
    snapshot: { realm_emoji: { "1": realmEmoji("1", "kloki") } },
    fetchData: async () => ({}),
  });
  store.candidates();
  store.handleRealmEmojiEvent({
    id: 1,
    type: "realm_emoji",
    op: "update",
    realm_emoji: { "3": realmEmoji("3", "boro") },
  });
  assert.deepEqual(
    store.candidates().map((candidate) => candidate.name),
    ["boro", "zulip"],
  );
});
