import { hexToBytes } from "../../../lib/hex.ts";

/**
 * What the server's `zulip://login?…` redirect carries at the end of a
 * sign-in: who signed in, and their API key, encrypted with the one-time pad
 * the app sent.
 */
export type WebAuthPayload = {
  realm: string;
  email: string;
  userId: number;
  otpEncryptedApiKey: string;
};

export const parseWebAuthUrl = (url: string): WebAuthPayload | null => {
  const match = /^zulip:\/\/login\/?\?([^#]*)/i.exec(url);
  if (!match) return null;
  const params = new URLSearchParams(match[1]);
  const realm = params.get("realm");
  const email = params.get("email");
  const userIdText = params.get("user_id");
  const otpEncryptedApiKey = params.get("otp_encrypted_api_key");
  if (!realm || !email || !userIdText || !otpEncryptedApiKey) return null;
  if (!/^\d+$/.test(userIdText)) return null;
  if (!/^[0-9a-fA-F]{64}$/.test(otpEncryptedApiKey)) return null;
  let origin: string;
  try {
    origin = new URL(realm).origin;
  } catch {
    return null;
  }
  return {
    realm: origin,
    email,
    userId: Number(userIdText),
    otpEncryptedApiKey,
  };
};

/** The API key: the encrypted key XOR the pad, byte by byte. */
export const decodeApiKey = (
  otpEncryptedApiKey: string,
  otp: string,
): string | null => {
  const encrypted = hexToBytes(otpEncryptedApiKey);
  const pad = hexToBytes(otp);
  if (!encrypted || !pad || encrypted.length !== pad.length) return null;
  return String.fromCharCode(...encrypted.map((byte, i) => byte ^ pad[i]));
};
