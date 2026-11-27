/**
 * Fills the DM-with-yourself of a DEV chat account with varied messages, to
 * have a long conversation to test the message list against.
 *
 *     KLOKI_DEV_EMAIL=… KLOKI_DEV_CODE=… node scripts/dev/seed-messages.mjs [count] [unread]
 *     KLOKI_DEV_EMAIL=… KLOKI_DEV_CODE=… node scripts/dev/seed-messages.mjs reset-unread [unread]
 *
 *     KLOKI_DEV_EMAIL=… KLOKI_DEV_CODE=… node scripts/dev/seed-messages.mjs unread
 *
 * The second form sends nothing: it marks the whole conversation read, then
 * its last `unread` messages unread again, to repeat a test of opening at the
 * first unread. The third prints which seeded messages are still unread.
 *
 * Signs in the way the app does (Kloki dev API → chat token → the realm's JWT
 * sign-in). The last `unread` messages are left unread. Dev only: it refuses
 * any realm that isn't under chat.dev.kloki.app.
 */
import { randomBytes } from "node:crypto";

const email = process.env.KLOKI_DEV_EMAIL;
const code = process.env.KLOKI_DEV_CODE;
const resetOnly = process.argv[2] === "reset-unread";
const count =
  resetOnly || process.argv[2] === "unread"
    ? 0
    : Number(process.argv[2] ?? 600);
const unread = Number(process.argv[3] ?? 150);
if (!email || !code) {
  console.error("Set KLOKI_DEV_EMAIL and KLOKI_DEV_CODE.");
  process.exit(1);
}

const KLOKI_API = "https://dev-api.kloki.app";
const json = { "Content-Type": "application/json" };
const form = { "Content-Type": "application/x-www-form-urlencoded" };

const signIn = async () => {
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

// A 2x2 PNG, to have an uploaded image to preview.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR4nGP8z8Dwn4GBgYGJAQoAHxcCAr7cCxsAAAAASUVORK5CYII=",
  "base64",
);

const WORDS =
  "kloki chat poruka tim sastanak danas sutra molim hvala super može deploy build test review branch release bug fix api server mobile".split(
    " ",
  );
const words = (n, seed) =>
  Array.from(
    { length: n },
    (_, i) => WORDS[(seed * 7 + i * 13) % WORDS.length],
  ).join(" ");

const templates = (i, uploadUrl) => [
  words(4 + (i % 9), i),
  `${words(6, i)} **${words(2, i + 1)}** i *${words(2, i + 2)}*, pa ~~${words(1, i + 3)}~~.`,
  `Pogledaj https://kloki.app/app/core/my-panel i [dokumentaciju](https://zulip.com/help/). ${words(5, i)}`,
  `${words(3, i)} :thumbs_up: :fire: 🎉 ${words(3, i + 4)} :rocket:`,
  `Evo koda:\n\`\`\`ts\nconst x${i} = await fetch("/api/${i}");\nif (!x${i}.ok) throw new Error("no");\n\`\`\`\n${words(4, i)}`,
  `> ${words(8, i)}\n\n${words(6, i + 5)}`,
  `Popis:\n* ${words(3, i)}\n* ${words(4, i + 1)}\n* ${words(2, i + 2)}\n\n1. prvo\n2. drugo`,
  `${words(30 + (i % 40), i)}.\n\n${words(25, i + 9)}.`,
  `Inline \`${words(1, i)}()\` i @**Dino Đanić** ${words(4, i)}`,
  uploadUrl ? `Slika: [slika-${i}.png](${uploadUrl})` : words(5, i),
  `# ${words(3, i)}\n${words(10, i + 2)}\n\n---\n${words(6, i + 3)}`,
  `|a|b|\n|---|---|\n|${words(1, i)}|${words(1, i + 1)}|\n|${i}|${i * 2}|`,
];

const resetUnread = async ({ realm, userId, auth }) => {
  const narrow = JSON.stringify([{ operator: "dm", operand: [userId] }]);
  const flags = (body) =>
    fetch(`${realm}/api/v1/messages/flags/narrow`, {
      method: "POST",
      headers: { ...form, Authorization: auth },
      body: new URLSearchParams({ narrow, flag: "read", ...body }),
    }).then((r) => r.json());
  await flags({
    anchor: "oldest",
    num_before: "0",
    num_after: "5000",
    op: "add",
  });
  const result = await flags({
    anchor: "newest",
    num_before: String(unread),
    num_after: "0",
    op: "remove",
  });
  console.log(`Marked unread: ${result.updated_count}`);
};

const printUnread = async ({ realm, userId, auth }) => {
  const query = new URLSearchParams({
    narrow: JSON.stringify([
      { operator: "dm", operand: [userId] },
      { operator: "is", operand: "unread" },
    ]),
    anchor: "oldest",
    num_before: "0",
    num_after: "1000",
    apply_markdown: "false",
  });
  const result = await fetch(`${realm}/api/v1/messages?${query}`, {
    headers: { Authorization: auth },
  }).then((r) => r.json());
  const numbers = result.messages.map(
    (m) => m.content.match(/^#(\d+)/)?.[1] ?? "?",
  );
  console.log(
    numbers.length === 0
      ? "Unread: 0"
      : `Unread: ${numbers.length}, from #${numbers[0]} to #${numbers.at(-1)}`,
  );
};

const main = async () => {
  const session = await signIn();
  const { realm, userId, auth } = session;
  console.log(`Signed in to ${realm} as user ${userId}`);
  if (resetOnly) return resetUnread(session);
  if (process.argv[2] === "unread") return printUnread(session);

  const upload = new FormData();
  upload.append("file", new Blob([PNG], { type: "image/png" }), "seed.png");
  const uploaded = await fetch(`${realm}/api/v1/user_uploads`, {
    method: "POST",
    headers: { Authorization: auth },
    body: upload,
  }).then((r) => r.json());
  const uploadUrl = uploaded.url ?? uploaded.uri ?? null;

  for (let i = 0; i < count; i++) {
    const options = templates(i, uploadUrl);
    const content = `#${i + 1} ${options[i % options.length]}`;
    for (;;) {
      const response = await fetch(`${realm}/api/v1/messages`, {
        method: "POST",
        headers: { ...form, Authorization: auth },
        body: new URLSearchParams({
          type: "direct",
          to: JSON.stringify([userId]),
          content,
          read_by_sender: JSON.stringify(i < count - unread),
        }),
      });
      if (response.status === 429) {
        const wait = Number(response.headers.get("retry-after") ?? 2);
        await new Promise((resolve) =>
          setTimeout(resolve, (wait + 0.2) * 1000),
        );
        continue;
      }
      if (!response.ok)
        throw new Error(`${response.status} ${await response.text()}`);
      break;
    }
    if ((i + 1) % 50 === 0) console.log(`${i + 1} / ${count}`);
  }
  console.log("Done.");
};

await main();
