import * as Crypto from "expo-crypto";

import { bytesToHex } from "@/lib/hex";

/**
 * A fresh one-time pad, 32 random bytes as hex. The server XORs the API key
 * with it, and Kloki's web seals its session with it, so that neither is
 * readable in the URL that brings it back to the app.
 */
export const generateOtp = (): string => bytesToHex(Crypto.getRandomBytes(32));

export const sha256 = async (data: Uint8Array): Promise<Uint8Array> =>
  new Uint8Array(
    await Crypto.digest(
      Crypto.CryptoDigestAlgorithm.SHA256,
      data as BufferSource,
    ),
  );
