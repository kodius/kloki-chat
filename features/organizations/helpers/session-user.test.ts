import assert from "node:assert/strict";
import { test } from "node:test";

import { sessionUserId } from "./session-user.ts";

const jwt = (claims: unknown) =>
  `header.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.signature`;

test("the user id in the token's claims", () => {
  assert.equal(sessionUserId(jwt({ user_id: 42, exp: 1 })), "42");
  assert.equal(sessionUserId(jwt({ user_id: "ab-12" })), "ab-12");
  assert.equal(sessionUserId(jwt({ user_id: 1, name: "Šime Đurić" })), "1");
});

test("nothing from what isn't such a token", () => {
  assert.equal(sessionUserId("not a jwt"), null);
  assert.equal(sessionUserId("a.b.c"), null);
  assert.equal(sessionUserId(jwt({ sub: 1 })), null);
  assert.equal(sessionUserId(jwt("text")), null);
});
