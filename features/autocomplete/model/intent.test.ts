import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { applyCompletion, autocompleteIntent } from "./intent.ts";

/** `^` marks the cursor; with two, the selection. */
const intent = (marked: string) => {
  const start = marked.indexOf("^");
  const rest = marked.slice(0, start) + marked.slice(start + 1);
  const second = rest.indexOf("^");
  const text =
    second === -1 ? rest : rest.slice(0, second) + rest.slice(second + 1);
  return autocompleteIntent(text, {
    start,
    end: second === -1 ? start : second,
  });
};

describe("mentions", () => {
  test("after the @, alone or after a space or punctuation", () => {
    assert.deepEqual(intent("@^"), {
      kind: "mention",
      query: "",
      silent: false,
      start: 0,
    });
    assert.deepEqual(intent("hi @An^"), {
      kind: "mention",
      query: "An",
      silent: false,
      start: 3,
    });
    assert.equal(intent("(@An^")?.kind, "mention");
    assert.equal(intent("hi\n@An^")?.kind, "mention");
  });

  test("silent, with an underscore", () => {
    assert.deepEqual(intent("@_An^"), {
      kind: "mention",
      query: "An",
      silent: true,
      start: 0,
    });
    assert.deepEqual(intent("@_^")?.query, "");
  });

  test("a name of several words, with what it's written in", () => {
    assert.equal(intent("@Ana Marija Šk^")?.query, "Ana Marija Šk");
    assert.equal(intent("@ana@kodius.com^")?.query, "ana@kodius.com");
  });

  test("not in the middle of a word, an e-mail, or finished syntax", () => {
    assert.equal(intent("mail@ko^"), null);
    assert.equal(intent("@ An^"), null);
    assert.equal(intent("@**Ana**^"), null);
    assert.equal(intent("@Ana `code^"), null);
  });

  test("only up to the cursor", () => {
    assert.equal(intent("@An^a and more")?.query, "An");
    assert.equal(intent("^@Ana"), null);
  });
});

describe("emoji", () => {
  test("a name, which may hold spaces and dashes", () => {
    assert.deepEqual(intent(":smi^"), {
      kind: "emoji",
      query: "smi",
      start: 0,
    });
    assert.equal(intent("ok :thumbs up^")?.query, "thumbs up");
    assert.equal(intent(":e-mail^")?.query, "e-mail");
    assert.equal(intent(":^")?.query, "");
    assert.equal(intent(":+1^")?.query, "+1");
  });

  test("not a time, a finished emoji, or a second colon", () => {
    assert.equal(intent("at 10:30^"), null);
    assert.equal(intent("::smi^"), null);
    assert.equal(intent(":smile:^"), null);
    assert.equal(intent(": smi^"), null);
    assert.equal(intent(":a\nb^"), null);
  });
});

describe("channel links", () => {
  test("after the #, plain or already in link syntax", () => {
    assert.deepEqual(intent("see #gen^"), {
      kind: "channel",
      query: "gen",
      start: 4,
    });
    assert.equal(intent("#**gen^")?.query, "gen");
    assert.equal(intent("#mobile team^")?.query, "mobile team");
    assert.equal(intent("#^")?.query, "");
  });

  test("not a heading, a finished link, or inside a word", () => {
    assert.equal(intent("# Title^"), null);
    assert.equal(intent("#**general**^"), null);
    assert.equal(intent("issue#12^"), null);
  });
});

test("the nearest syntax to the cursor wins", () => {
  assert.equal(intent("@Ana :smi^")?.kind, "emoji");
  assert.equal(intent("#general @An^")?.kind, "mention");
});

test("a selection: its end is the cursor, and it mustn't cut the syntax", () => {
  assert.equal(intent("@^An^")?.query, "An");
  assert.equal(intent("^hi @An^"), null);
});

test("nothing far behind the cursor is looked at", () => {
  assert.equal(intent(`@${"a".repeat(200)}^`), null);
});

describe("applying a completion", () => {
  const at = (text: string, cursor: number) =>
    autocompleteIntent(text, { start: cursor, end: cursor })!;

  test("replaces from the syntax to the cursor, and adds a space", () => {
    assert.deepEqual(
      applyCompletion("hi @An", 6, at("hi @An", 6), "@**Ana Anić**"),
      { text: "hi @**Ana Anić** ", cursor: 17 },
    );
  });

  test("keeps what follows, without doubling the space", () => {
    assert.deepEqual(
      applyCompletion("hi @An there", 6, at("hi @An there", 6), "@**Ana**"),
      { text: "hi @**Ana** there", cursor: 12 },
    );
    assert.deepEqual(applyCompletion(":smi!", 4, at(":smi!", 4), ":smile:"), {
      text: ":smile: !",
      cursor: 8,
    });
  });
});
