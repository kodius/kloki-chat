import assert from "node:assert/strict";
import { test } from "node:test";

import { guestRealmUrl } from "./guest-realm.ts";

const SUFFIX = ".chat.kloki.app";

test("a short name, a host or a URL of a Kloki realm", () => {
  assert.equal(
    guestRealmUrl(" Kodius ", SUFFIX),
    "https://kodius.chat.kloki.app",
  );
  assert.equal(
    guestRealmUrl("kodius.chat.kloki.app", SUFFIX),
    "https://kodius.chat.kloki.app",
  );
  assert.equal(
    guestRealmUrl("https://kodius.chat.dev.kloki.app/login/", SUFFIX),
    "https://kodius.chat.dev.kloki.app",
  );
  assert.equal(
    guestRealmUrl("boro123", ".chat.dev.kloki.app"),
    "https://boro123.chat.dev.kloki.app",
  );
});

test("nothing that isn't one", () => {
  for (const typed of [
    "",
    "chat.zulip.org",
    "https://evil.com/kodius.chat.kloki.app",
    "kodius.chat.kloki.app.evil.com",
    "http://kodius.chat.kloki.app",
    "a.b.chat.kloki.app",
    "ko dius",
  ]) {
    assert.equal(guestRealmUrl(typed, SUFFIX), null, typed);
  }
});
