/**
 * Gives a channel of a DEV chat account topics to test the Channels tab
 * against: long, resolved, unnamed and muted ones, the newest messages left
 * unread, one of them mentioning the account itself.
 *
 * The channel is a shared one, so this never mentions anyone else.
 *
 *     KLOKI_DEV_EMAIL=… KLOKI_DEV_CODE=… node scripts/dev/seed-channels.mjs [channel]
 *
 * Seeds the named channel, or the first one the account is in. It creates no
 * channel: a plain member may not. Run again to add more messages.
 */
import { form, signIn } from "./sign-in.mjs";

/** [topic, how many messages, how many of them unread] */
const TOPICS = [
  ["plan sprinta", 8, 3],
  ["✔ deploy na produkciju", 3, 0],
  ["", 2, 1],
  ["bugovi", 60, 5],
  ["buka", 4, 4],
  ["newsletter", 5, 2],
];

const main = async () => {
  const { realm, auth } = await signIn();
  const call = async (method, path, params) => {
    for (;;) {
      const response = await fetch(`${realm}/api/v1${path}`, {
        method,
        headers: { ...form, Authorization: auth },
        body: new URLSearchParams(
          Object.entries(params).map(([key, value]) => [
            key,
            typeof value === "string" ? value : JSON.stringify(value),
          ]),
        ),
      });
      if (response.status === 429) {
        const wait = Number(response.headers.get("retry-after") ?? 2);
        await new Promise((resolve) =>
          setTimeout(resolve, (wait + 0.2) * 1000),
        );
        continue;
      }
      const result = await response.json();
      if (!response.ok) throw new Error(`${path}: ${JSON.stringify(result)}`);
      return result;
    }
  };

  const me = await fetch(`${realm}/api/v1/users/me`, {
    headers: { Authorization: auth },
  }).then((r) => r.json());
  const { subscriptions } = await fetch(
    `${realm}/api/v1/users/me/subscriptions`,
    { headers: { Authorization: auth } },
  ).then((r) => r.json());
  const wanted = process.argv[2];
  const channel = wanted
    ? subscriptions.find((subscription) => subscription.name === wanted)
    : subscriptions[0];
  if (!channel) throw new Error("The account isn't in that channel.");

  for (const [topic, count, unread] of TOPICS) {
    for (let i = 0; i < count; i++) {
      await call("POST", "/messages", {
        type: "stream",
        to: channel.stream_id,
        topic,
        // Mentions only the account itself. Never a wildcard: the channel
        // is shared, and `@all` e-mails everyone in it.
        content: `${topic || "bez teme"} #${i + 1}${i === count - 1 && unread ? ` @**${me.full_name}**` : ""}`,
        read_by_sender: i < count - unread,
      });
    }
    console.log(`#${channel.name} > ${topic || "(no topic)"}: ${count}`);
  }

  await call("POST", "/user_topics", {
    stream_id: channel.stream_id,
    topic: "buka",
    visibility_policy: 1,
  });
  console.log("Done.");
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
