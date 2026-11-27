import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";

import { bytesToHex } from "../../../lib/hex.ts";
import { openKlokiSession } from "./open-kloki-session.ts";

const sha256 = async (data: Uint8Array) =>
  new Uint8Array(createHash("sha256").update(data).digest());

// The sealing side, as Kloki's web app does it (sealForApp).
const seal = (session: string, otp: string) => {
  const data = new TextEncoder().encode(session);
  const pad = Buffer.from(otp, "hex");
  const out = new Uint8Array(data.length);
  for (let block = 0; block * 32 < data.length; block++) {
    const index = Buffer.alloc(4);
    index.writeUInt32BE(block);
    const stream = createHash("sha256").update(pad).update(index).digest();
    for (let i = 0; i < 32 && block * 32 + i < data.length; i++) {
      out[block * 32 + i] = data[block * 32 + i] ^ stream[i];
    }
  }
  return bytesToHex(out);
};

const otp = "fedcba9876543210".repeat(4);

test("open a session longer than one block", async () => {
  const session = "eyJhbGciOiJIUzI1NiJ9.".repeat(8) + "šđčćž";
  assert.equal(
    await openKlokiSession(seal(session, otp), otp, sha256),
    session,
  );
});

test("null for non-hex input", async () => {
  assert.equal(await openKlokiSession("xyz", otp, sha256), null);
  assert.equal(await openKlokiSession("0a", "nope", sha256), null);
});

test("no session with the wrong pad", async () => {
  const sealed = seal("a session token", otp);
  const wrong = "ff".repeat(32);
  const opened = await openKlokiSession(sealed, wrong, sha256);
  assert.notEqual(opened, "a session token");
});
