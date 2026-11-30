import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { matchName, normalizeForMatch } from "./match.ts";
import {
  mentionMarkdown,
  mentionResults,
  type MentionCandidateUser,
  type MentionContext,
  type MentionResult,
} from "./mention-results.ts";

const user = (
  userId: number,
  fullName: string,
  fields: Partial<MentionCandidateUser> = {},
): MentionCandidateUser => ({
  userId,
  fullName,
  email: `${fullName.toLowerCase().replace(/ /g, ".")}@kodius.com`,
  isBot: false,
  isActive: true,
  ...fields,
});

const context = (fields: Partial<MentionContext> = {}): MentionContext => ({
  selfUserId: 7,
  toChannel: false,
  latestMessageIdInConversation: () => null,
  latestMessageIdInChannel: () => null,
  latestDmMessageId: () => null,
  ...fields,
});

const label = (result: MentionResult) =>
  result.kind === "user"
    ? result.fullName
    : result.kind === "group"
      ? `*${result.name}*`
      : `@${result.option}`;

const names = (
  raw: string,
  users: MentionCandidateUser[],
  ctx = context(),
  groups: Parameters<typeof mentionResults>[2] = [],
  silent = false,
) => mentionResults({ raw, silent }, users, groups, ctx).map(label);

describe("matching a name", () => {
  const match = (query: string, name: string) =>
    matchName(normalizeForMatch(query), normalizeForMatch(name));

  test("whole, start, or word starts in order", () => {
    assert.equal(match("ana anić", "Ana Anić"), "exact");
    assert.equal(match("ana a", "Ana Anić"), "prefix");
    assert.equal(match("an an", "Ana Anić"), "wordPrefixes");
    assert.equal(match("anić", "Ana Anić"), "wordPrefixes");
    assert.equal(match("anić ana", "Ana Anić"), null);
    assert.equal(match("na", "Ana Anić"), null);
  });

  test("accents and case don't matter, either way", () => {
    assert.equal(match("ANIC", "Ana Anić"), "wordPrefixes");
    assert.equal(match("đanić", "Dino Danic"), "wordPrefixes");
    assert.equal(match("dan", "Dino Đanić"), "wordPrefixes");
    assert.equal(match("sasa", "Saša Žužić"), "prefix");
  });
});

describe("which users, in what order", () => {
  const ana = user(11, "Ana Anić");
  const anton = user(12, "Anton Babić");
  const ivana = user(13, "Ivana Car");
  const bot = user(14, "Ana Bot", { isBot: true });

  test("better name matches first, then by name; bots after people", () => {
    assert.deepEqual(names("an", [anton, bot, ana, ivana]), [
      "Ana Anić",
      "Anton Babić",
      "Ana Bot",
    ]);
    assert.deepEqual(names("ana anić", [bot, ana]), ["Ana Anić"]);
  });

  test("an empty query lists everyone active", () => {
    const gone = user(15, "Zora Stara", { isActive: false });
    assert.deepEqual(names("", [ivana, gone, ana]), [
      "@all",
      "Ana Anić",
      "Ivana Car",
    ]);
  });

  test("in a channel, who wrote last in the topic, then in the channel", () => {
    const ctx = context({
      toChannel: true,
      latestMessageIdInConversation: (id) => (id === 12 ? 50 : null),
      latestMessageIdInChannel: (id) =>
        id === 13 ? 40 : id === 11 ? 30 : null,
    });
    assert.deepEqual(names("", [ana, anton, ivana], ctx).slice(2), [
      "Anton Babić",
      "Ivana Car",
      "Ana Anić",
    ]);
  });

  test("then who the user last wrote with in DMs", () => {
    const ctx = context({
      latestDmMessageId: (id) => (id === 13 ? 9 : id === 12 ? 5 : null),
    });
    assert.deepEqual(names("", [ana, anton, ivana], ctx).slice(1), [
      "Ivana Car",
      "Anton Babić",
      "Ana Anić",
    ]);
  });

  test("a match on the e-mail alone comes last, after groups", () => {
    const odd = user(16, "Zvonko", { email: "anzelm@kodius.com" });
    assert.deepEqual(
      names("an", [odd, ana], context(), [
        { id: 1, name: "Analitika", isSystemGroup: false, deactivated: false },
      ]),
      ["Ana Anić", "*Analitika*", "Zvonko"],
    );
  });
});

describe("groups and wildcards", () => {
  test("system and deactivated groups are left out", () => {
    assert.deepEqual(
      names("", [], context(), [
        { id: 1, name: "dev", isSystemGroup: false, deactivated: false },
        {
          id: 2,
          name: "role:members",
          isSystemGroup: true,
          deactivated: false,
        },
        { id: 3, name: "old", isSystemGroup: false, deactivated: true },
      ]),
      ["@all", "*dev*"],
    );
  });

  test("one of the words for everyone, and the topic when writing to a channel", () => {
    const toChannel = context({ toChannel: true });
    assert.deepEqual(names("", [], toChannel), ["@all", "@topic"]);
    assert.deepEqual(names("ch", [], toChannel), ["@channel"]);
    assert.deepEqual(names("str", [], toChannel), ["@stream"]);
    assert.deepEqual(names("ever", []), ["@everyone"]);
    assert.deepEqual(names("ch", []), []);
    assert.deepEqual(names("to", []), []);
  });

  test("no wildcard for a silent mention", () => {
    assert.deepEqual(names("", [], context({ toChannel: true }), [], true), []);
  });
});

describe("the Markdown", () => {
  const unique = { silent: false, isNameAmbiguous: () => false };

  test("a user, with the id only when the name is shared", () => {
    const ana: MentionResult = {
      kind: "user",
      userId: 11,
      fullName: "Ana Anić",
    };
    assert.equal(mentionMarkdown(ana, unique), "@**Ana Anić**");
    assert.equal(
      mentionMarkdown(ana, { silent: true, isNameAmbiguous: () => true }),
      "@_**Ana Anić|11**",
    );
  });

  test("a group and the wildcards", () => {
    assert.equal(
      mentionMarkdown({ kind: "group", id: 1, name: "dev" }, unique),
      "@*dev*",
    );
    assert.equal(
      mentionMarkdown(
        { kind: "group", id: 1, name: "dev" },
        { ...unique, silent: true },
      ),
      "@_*dev*",
    );
    assert.equal(
      mentionMarkdown({ kind: "wildcard", option: "all" }, unique),
      "@**all**",
    );
    assert.equal(
      mentionMarkdown({ kind: "wildcard", option: "stream" }, unique),
      "@**channel**",
    );
    assert.equal(
      mentionMarkdown({ kind: "wildcard", option: "topic" }, unique),
      "@**topic**",
    );
  });
});
