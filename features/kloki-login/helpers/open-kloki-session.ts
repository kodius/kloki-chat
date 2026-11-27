import { hexToBytes } from "../../../lib/hex.ts";

type Sha256 = (data: Uint8Array) => Promise<Uint8Array>;

const BLOCK = 32;

/**
 * The Kloki session in `sealed`, as Kloki's web sign-in seals it with the
 * one-time pad `otp` this app sent.
 *
 * Sealed is hex: the session's UTF-8 bytes, XOR the keystream
 * SHA-256(pad ‖ block index as 4 bytes, big-endian), block after block. The
 * same as `sealForApp` in Kloki's web app
 * (apps/users/features/chat/helpers/app-handoff.ts).
 *
 * Null if either isn't hex, or the result isn't UTF-8.
 */
export const openKlokiSession = async (
  sealed: string,
  otp: string,
  sha256: Sha256,
): Promise<string | null> => {
  const sealedBytes = hexToBytes(sealed);
  const pad = hexToBytes(otp);
  if (!sealedBytes || !pad) return null;

  const out = new Uint8Array(sealedBytes.length);
  for (let block = 0; block * BLOCK < sealedBytes.length; block++) {
    const input = new Uint8Array(pad.length + 4);
    input.set(pad);
    new DataView(input.buffer).setUint32(pad.length, block);
    const stream = await sha256(input);
    for (let i = 0; i < BLOCK && block * BLOCK + i < sealedBytes.length; i++) {
      out[block * BLOCK + i] = sealedBytes[block * BLOCK + i] ^ stream[i];
    }
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(out);
  } catch {
    return null;
  }
};
