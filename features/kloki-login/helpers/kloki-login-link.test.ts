import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  allowedRealm,
  klokiLoginEmail,
  parseKlokiLoginUrl,
} from "./kloki-login-link.ts";

const jwt = (claims: object) =>
  `e30.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.sig`;

describe("allowedRealm", () => {
  test("accept production and dev realms", () => {
    assert.equal(
      allowedRealm("https://kodius.chat.kloki.app"),
      "https://kodius.chat.kloki.app",
    );
    assert.equal(
      allowedRealm("https://Kodius.chat.dev.kloki.app/login/"),
      "https://kodius.chat.dev.kloki.app",
    );
  });

  test("no other hosts", () => {
    for (const realm of [
      "https://chat.zulip.org",
      "https://chat.kloki.app",
      "https://.chat.kloki.app",
      "https://a.b.chat.kloki.app",
      "https://kodius.chat.kloki.app.evil.com",
      "https://evilchat.kloki.app",
      "not a url",
    ]) {
      assert.equal(allowedRealm(realm), null, realm);
    }
  });

  test("no http, port or credentials", () => {
    assert.equal(allowedRealm("http://kodius.chat.kloki.app"), null);
    assert.equal(allowedRealm("https://kodius.chat.kloki.app:8443"), null);
    assert.equal(allowedRealm("https://user@kodius.chat.kloki.app"), null);
  });
});

describe("parseKlokiLoginUrl", () => {
  const realm = "https://kodius.chat.kloki.app";

  test("parse a link from Kloki GO, under both schemes", () => {
    for (const scheme of ["konvo", "kloki-chat"]) {
      assert.deepEqual(
        parseKlokiLoginUrl(
          `${scheme}://kloki-login?realm=${encodeURIComponent(realm)}&token=abc`,
        ),
        { realm, token: "abc", sealedSession: null },
      );
    }
  });

  test("keep the sealed session of a web sign-in", () => {
    assert.equal(
      parseKlokiLoginUrl(
        `konvo://kloki-login?realm=${realm}&token=abc&session=0a0b`,
      )?.sealedSession,
      "0a0b",
    );
  });

  test("no other scheme, host, realm, or missing token", () => {
    for (const url of [
      `zulip://kloki-login?realm=${realm}&token=abc`,
      `konvo://login?realm=${realm}&token=abc`,
      `konvo://kloki-login?realm=https://chat.zulip.org&token=abc`,
      `konvo://kloki-login?realm=${realm}`,
      `konvo://kloki-login?realm=${realm}&token=`,
      `konvo://kloki-login`,
    ]) {
      assert.equal(parseKlokiLoginUrl(url), null, url);
    }
  });
});

describe("klokiLoginEmail", () => {
  test("read the email claim", () => {
    assert.equal(
      klokiLoginEmail(jwt({ email: "dino@kodius.com" })),
      "dino@kodius.com",
    );
  });

  test("null without the claim or for a non-JWT", () => {
    assert.equal(klokiLoginEmail(jwt({ sub: "1" })), null);
    assert.equal(klokiLoginEmail("abc"), null);
    assert.equal(klokiLoginEmail("a.!!!.c"), null);
  });
});
