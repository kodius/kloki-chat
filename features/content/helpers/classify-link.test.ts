import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  channelNarrow,
  dmNarrow,
  MENTIONS_NARROW,
  STARRED_NARROW,
  topicNarrow,
} from "../../messages/helpers/narrow.ts";
import { classifyLink } from "./classify-link.ts";
import {
  decodeHashComponent,
  messageLink,
  type LinkContext,
} from "./internal-link.ts";

const REALM = "https://kodius.chat.kloki.app";
const channels = new Map([
  [378, "api design"],
  [5, "dev"],
  [9, "123-numbers"],
]);
const context: LinkContext = {
  realmUrl: REALM,
  selfUserId: 7,
  hasChannel: (id) => channels.has(id),
  channelIdByName: (name) =>
    [...channels].find(([, other]) => other === name)?.[0] ?? null,
};

const narrowOf = (
  href: string,
): { key?: string; near?: number | null; kind?: string } | null => {
  const target = classifyLink(href, context);
  return target?.kind === "narrow"
    ? { key: target.narrow.key, near: target.nearMessageId }
    : target;
};

describe("links into the chat", () => {
  test("a channel, by id and slug, relative or absolute", () => {
    const expected = { key: channelNarrow(5).key, near: null };
    assert.deepEqual(narrowOf("/#narrow/channel/5-dev"), expected);
    assert.deepEqual(narrowOf("#narrow/stream/5-dev"), expected);
    assert.deepEqual(narrowOf(`${REALM}/#narrow/channel/5-dev/`), expected);
    // The slug is decoration: the id decides.
    assert.deepEqual(narrowOf("/#narrow/channel/5-renamed"), expected);
  });

  test("a channel by name alone, the old way, even a name that starts with digits", () => {
    assert.deepEqual(narrowOf("/#narrow/stream/dev"), {
      key: channelNarrow(5).key,
      near: null,
    });
    assert.deepEqual(narrowOf("/#narrow/stream/api.20design"), {
      key: channelNarrow(378).key,
      near: null,
    });
    assert.deepEqual(narrowOf("/#narrow/stream/123-numbers"), {
      key: channelNarrow(9).key,
      near: null,
    });
  });

  test("a channel not known here still opens, by its id", () => {
    assert.deepEqual(narrowOf("/#narrow/channel/77-secret"), {
      key: channelNarrow(77).key,
      near: null,
    });
    assert.equal(narrowOf("/#narrow/channel/no-such")?.kind, "web");
  });

  test("a topic, with the message it points at", () => {
    assert.deepEqual(
      narrowOf(
        "/#narrow/channel/378-api-design/topic/notation.20for.20near.20links/near/1972281",
      ),
      {
        key: topicNarrow(378, "notation for near links").key,
        near: 1972281,
      },
    );
    assert.deepEqual(narrowOf("/#narrow/channel/5-dev/topic/a.2Fb/with/12"), {
      key: topicNarrow(5, "a/b").key,
      near: 12,
    });
  });

  test("DMs, one-on-one and group", () => {
    assert.deepEqual(narrowOf("/#narrow/dm/11-Ana"), {
      key: dmNarrow([11], 7).key,
      near: null,
    });
    assert.deepEqual(narrowOf("/#narrow/pm-with/7,11,12-group/near/5"), {
      key: dmNarrow([11, 12], 7).key,
      near: 5,
    });
  });

  test("mentions and starred", () => {
    assert.equal(narrowOf("/#narrow/is/mentioned")?.key, MENTIONS_NARROW.key);
    assert.equal(narrowOf("/#narrow/is/starred")?.key, STARRED_NARROW.key);
  });

  test("what this app has no view of is a web link", () => {
    for (const href of [
      "/#narrow/is/unread",
      "/#narrow/channel/5-dev/-topic/x",
      "/#narrow/search/hello",
      "/#narrow/channel/5-dev/topic",
      "/#narrow/topic/x",
      "/#narrow/channel/5-dev/near/abc",
      "/#settings/profile",
      "/help/#narrow/channel/5-dev",
    ]) {
      assert.equal(classifyLink(href, context)?.kind, "web", href);
    }
  });

  test("the same path on another server is that server's", () => {
    assert.deepEqual(
      classifyLink("https://chat.zulip.org/#narrow/channel/5-dev", context),
      { kind: "web", url: "https://chat.zulip.org/#narrow/channel/5-dev" },
    );
  });
});

describe("other links", () => {
  test("Kloki's web app goes to the system, for Kloki GO", () => {
    assert.deepEqual(
      classifyLink("https://kloki.app/app/core/my-panel", context),
      { kind: "kloki", url: "https://kloki.app/app/core/my-panel" },
    );
    assert.equal(
      classifyLink("https://dev.kloki.app/x", context)?.kind,
      "kloki",
    );
    // Not the chat's own host, and not a look-alike.
    assert.equal(classifyLink(`${REALM}/help/`, context)?.kind, "web");
    assert.equal(
      classifyLink("https://kloki.app.evil.com/", context)?.kind,
      "web",
    );
    assert.equal(classifyLink("http://kloki.app/", context)?.kind, "web");
  });

  test("a relative link is the realm's", () => {
    assert.deepEqual(classifyLink("/help/", context), {
      kind: "web",
      url: `${REALM}/help/`,
    });
  });

  test("an uploaded file, by the realm's id and the file's path", () => {
    const expected = {
      kind: "upload",
      realmId: 2,
      filename: "ab/my%20file.pdf",
    };
    assert.deepEqual(
      classifyLink("/user_uploads/2/ab/my%20file.pdf", context),
      expected,
    );
    assert.deepEqual(
      classifyLink(`${REALM}/user_uploads/2/ab/my%20file.pdf`, context),
      expected,
    );
    // Not an upload: another server's, and the listing itself.
    assert.equal(
      classifyLink("https://chat.zulip.org/user_uploads/2/ab/f.pdf", context)
        ?.kind,
      "web",
    );
    assert.equal(classifyLink("/user_uploads/", context)?.kind, "web");
  });

  test("other schemes are the system's", () => {
    assert.deepEqual(classifyLink("mailto:a@b.hr", context), {
      kind: "system",
      url: "mailto:a@b.hr",
    });
  });

  test("not a URL", () => {
    assert.equal(classifyLink("https://", context), null);
  });
});

test("decoding a fragment part", () => {
  assert.equal(decodeHashComponent("a.20b.2Ec"), "a b.c");
  assert.equal(decodeHashComponent("neko.20.C4.8Dudo"), "neko čudo");
  assert.equal(decodeHashComponent(".1"), null);
  assert.equal(decodeHashComponent(".FF"), null);
});

test("a link to a message leads back to its conversation, at it", () => {
  const topic = messageLink(REALM, topicNarrow(5, "plan: v2.0"), 42, "dev");
  assert.equal(
    topic,
    `${REALM}/#narrow/channel/5-dev/topic/plan.3A.20v2.2E0/near/42`,
  );
  const backTopic = classifyLink(topic, context);
  assert.deepEqual(
    backTopic?.kind === "narrow" && [
      backTopic.narrow.key,
      backTopic.nearMessageId,
    ],
    [topicNarrow(5, "plan: v2.0").key, 42],
  );
  const dm = messageLink(REALM, dmNarrow([11, 12], 7), 9, null);
  assert.equal(dm, `${REALM}/#narrow/dm/7,11,12-group/near/9`);
  const backDm = classifyLink(dm, context);
  assert.equal(
    backDm?.kind === "narrow" && backDm.narrow.key,
    dmNarrow([11, 12], 7).key,
  );
});
