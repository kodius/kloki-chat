import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { bytesToHex } from "../../../lib/hex.ts";
import { decodeApiKey, parseWebAuthUrl } from "./web-auth-payload.ts";

const otp = "0123456789abcdef".repeat(4);
const apiKey = "aBcDeFgHiJkLmNoPqRsTuVwXyZ012345";

const encode = (key: string, pad: string) =>
  bytesToHex(
    Uint8Array.from(
      key,
      (char, i) =>
        char.charCodeAt(0) ^ parseInt(pad.slice(i * 2, i * 2 + 2), 16),
    ),
  );

describe("parseWebAuthUrl", () => {
  const encrypted = encode(apiKey, otp);
  const url =
    "zulip://login?realm=https%3A%2F%2Fkodius.chat.kloki.app&email=dino%40kodius.com" +
    `&user_id=42&otp_encrypted_api_key=${encrypted}`;

  test("parse the redirect", () => {
    assert.deepEqual(parseWebAuthUrl(url), {
      realm: "https://kodius.chat.kloki.app",
      email: "dino@kodius.com",
      userId: 42,
      otpEncryptedApiKey: encrypted,
    });
  });

  test("no other scheme or host", () => {
    assert.equal(parseWebAuthUrl(url.replace("zulip://", "https://")), null);
    assert.equal(parseWebAuthUrl(url.replace("login", "logout")), null);
  });

  test("no missing or malformed fields", () => {
    assert.equal(parseWebAuthUrl(url.replace("user_id=42", "user_id=x")), null);
    assert.equal(parseWebAuthUrl(url.replace(encrypted, "abcd")), null);
    assert.equal(
      parseWebAuthUrl(url.replace("&email=dino%40kodius.com", "")),
      null,
    );
  });
});

describe("decodeApiKey", () => {
  test("decode with the pad", () => {
    assert.equal(decodeApiKey(encode(apiKey, otp), otp), apiKey);
  });

  test("null for a pad of another length or non-hex", () => {
    assert.equal(decodeApiKey(encode(apiKey, otp), otp.slice(2)), null);
    assert.equal(decodeApiKey("zz", "zz"), null);
  });
});
