/**
 * Signs in to a DEV chat account the way the app does (Kloki dev API → chat
 * token → the realm's JWT sign-in), for the scripts in this folder.
 *
 * Dev only: it refuses any realm that isn't under chat.dev.kloki.app.
 */
import { randomBytes } from "node:crypto";

const email = process.env.KLOKI_DEV_EMAIL;
const code = process.env.KLOKI_DEV_CODE;
if (!email || !code) {
  console.error("Set KLOKI_DEV_EMAIL and KLOKI_DEV_CODE.");
  process.exit(1);
}

const KLOKI_API = "https://dev-api.kloki.app";
const json = { "Content-Type": "application/json" };
export const form = { "Content-Type": "application/x-www-form-urlencoded" };

export const signIn = async () => {
  const login = await fetch(`${KLOKI_API}/api/sessions/v2/login`, {
    method: "POST",
    headers: json,
    body: JSON.stringify({ email, token: code }),
  }).then((r) => r.json());
  const chat = await fetch(`${KLOKI_API}/api/chat/login-token`, {
    method: "POST",
    headers: { ...json, Authorization: `Bearer ${login.auth_token}` },
    body: JSON.stringify({ source: "go" }),
  }).then((r) => r.json());
  const realm = chat.realm_url;
  if (!/^https:\/\/[a-z0-9-]+\.chat\.dev\.kloki\.app$/.test(realm)) {
    throw new Error(`Not a dev realm: ${realm}`);
  }
  const otp = randomBytes(32);
  const response = await fetch(`${realm}/accounts/login/jwt/`, {
    method: "POST",
    redirect: "manual",
    headers: form,
    body: new URLSearchParams({
      token: chat.token,
      mobile_flow_otp: otp.toString("hex"),
    }),
  });
  const location = new URL(
    response.headers.get("location").replace("zulip://", "https://"),
  );
  const encrypted = Buffer.from(
    location.searchParams.get("otp_encrypted_api_key"),
    "hex",
  );
  const apiKey = Buffer.from(
    encrypted.map((byte, i) => byte ^ otp[i]),
  ).toString("latin1");
  return {
    realm,
    userId: Number(location.searchParams.get("user_id")),
    auth: `Basic ${Buffer.from(`${location.searchParams.get("email")}:${apiKey}`).toString("base64")}`,
  };
};
