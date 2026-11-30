import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  channelLinkMarkdown,
  channelResults,
  topicResults,
} from "./channel-results.ts";
import {
  buildEmojiCandidates,
  emojiResults,
  type EmojiCandidate,
} from "./emoji-results.ts";

describe("channels", () => {
  const channels = [
    { stream_id: 1, name: "general" },
    { stream_id: 2, name: "Gen Z" },
    { stream_id: 3, name: "dev general" },
    { stream_id: 4, name: "generators", is_archived: true },
    { stream_id: 5, name: "design" },
  ];
  const names = (
    query: string,
    context = {
      composingToChannelId: null as number | null,
      subscribed: [1, 2, 3, 5],
    },
  ) =>
    channelResults(query, channels, {
      composingToChannelId: context.composingToChannelId,
      isSubscribed: (id) => context.subscribed.includes(id),
    }).map((channel) => channel.name);

  test("by how well the name matches, then by name; archived left out", () => {
    assert.deepEqual(names("gen"), ["Gen Z", "general", "dev general"]);
    assert.deepEqual(names("general"), ["general", "dev general"]);
  });

  test("the channel being written to first, then the ones the user is in", () => {
    assert.deepEqual(
      names("", { composingToChannelId: 5, subscribed: [3, 5] }),
      ["design", "dev general", "Gen Z", "general"],
    );
  });

  test("the Markdown, with a plain link for a name the syntax can't hold", () => {
    assert.equal(
      channelLinkMarkdown({ stream_id: 1, name: "mobile team" }),
      "#**mobile team**",
    );
    assert.equal(
      channelLinkMarkdown({ stream_id: 7, name: "R&D > web*" }),
      "[#R&amp;D &gt; web&#42;](#narrow/channel/7-R.26D-.3E-web.2A)",
    );
  });
});

test("topics holding the text, the one typed in full left out", () => {
  const topics = [{ name: "Plan sprinta" }, { name: "" }, { name: "plan" }];
  assert.deepEqual(topicResults("plan", topics, "general chat"), [
    "Plan sprinta",
  ]);
  assert.deepEqual(topicResults("CHAT", topics, "general chat"), [""]);
  assert.deepEqual(topicResults("", topics, "general chat"), [
    "Plan sprinta",
    "plan",
  ]);
});

describe("emoji", () => {
  const candidates = buildEmojiCandidates({
    codeToNames: {
      "1f600": ["grinning"],
      "1f44d": ["+1", "thumbs_up", "like"],
      "1f389": ["tada", "party_popper"],
      "1f44e": ["-1", "thumbs_down"],
      "1f60a": ["blush", "smile_blush"],
      "1f1ed-1f1f7": ["flag_croatia"],
      "1f431": ["cat", "kloki"],
    },
    realmEmoji: [
      { id: "204", name: "kloki", url: "/user_avatars/2/emoji/204.png" },
    ],
    zulipExtraUrl: "/static/zulip.png",
  });
  const names = (query: string, list: readonly EmojiCandidate[] = candidates) =>
    emojiResults(query, list).map((candidate) => candidate.name);

  test("offered in order: popular, the realm's, :zulip:, the rest", () => {
    assert.deepEqual(names(""), [
      "+1",
      "tada",
      "kloki",
      "zulip",
      "grinning",
      "-1",
      "blush",
      "flag_croatia",
      "cat",
    ]);
  });

  test("a realm emoji takes its name from the Unicode one that had it", () => {
    const kloki = candidates.filter(
      (candidate) =>
        candidate.name === "kloki" || candidate.aliases.includes("kloki"),
    );
    assert.deepEqual(
      kloki.map((candidate) => candidate.kind),
      ["image"],
    );
  });

  test("whole name, start, start of a word, then anywhere", () => {
    assert.deepEqual(names("thumbs"), ["+1", "-1"]);
    assert.deepEqual(names("up"), ["+1"]);
    assert.deepEqual(names("blush"), ["blush"]);
    assert.deepEqual(names("thumbs up"), ["+1"]);
    assert.deepEqual(names("roa"), ["flag_croatia"]);
    // Two letters anywhere would match half of them.
    assert.deepEqual(names("um"), []);
  });

  test("the emoji itself finds it", () => {
    assert.deepEqual(names("🎉"), ["tada"]);
  });

  test("several code points are one emoji", () => {
    const flag = candidates.find(
      (candidate) => candidate.name === "flag_croatia",
    );
    assert.equal(flag?.kind === "unicode" && flag.emoji, "🇭🇷");
  });

  test("before the Unicode data has come there are still the realm's own", () => {
    const early = buildEmojiCandidates({
      codeToNames: null,
      realmEmoji: [{ id: "1", name: "kloki", url: "/k.png" }],
      zulipExtraUrl: "/z.png",
    });
    assert.deepEqual(names("", early), ["kloki", "zulip"]);
  });
});
