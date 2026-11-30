/**
 * Sends one message per kind of formatting to the DM-with-yourself of a DEV
 * chat account, to look at how each is drawn.
 *
 *     KLOKI_DEV_EMAIL=… KLOKI_DEV_CODE=… node scripts/dev/seed-content.mjs
 *
 * Only that DM: nobody else is written to or mentioned.
 */
import { form, signIn } from "./sign-in.mjs";

const messages = (name, channel) => [
  "# Naslov 1\n## Naslov 2\n### Naslov 3\nObičan tekst ispod naslova.",
  "**podebljano**, *kurziv*, ~~prekriženo~~, `inline kod` i sve **zajedno s *kurzivom* unutra**.",
  "* prva\n* druga\n    * ugniježđena\n    * još jedna\n* treća\n\n7. sedma\n8. osma",
  "> Citat u jednom retku.\n\nPa odgovor na njega.\n\n---\n\nI tekst nakon crte.",
  '```ts\nconst greet = (name: string): string => {\n  // pozdrav\n  return `Bok, ${name}!`;\n};\nconsole.log(greet("Kloki"), 42);\n```',
  "```\nkod bez jezika\n  s uvlakom\n```",
  `Spominjanje: @**${name}**, tiho: @_**${name}**.`,
  ":tada: :thumbs_up: :croatia: 🪿 i Zulipov :zulip:",
  "```spoiler\nSkriveno bez naslova.\n```",
  "```spoiler Rješenje zadatka\nOdgovor je **42**.\n\n* s listom\n* unutra\n```",
  "| zadano | lijevo | sredina | desno |\n| - | :- | :-: | -: |\n| a | b | c | d |\n| dulji tekst | dulji tekst | dulji tekst | dulji tekst |",
  "Sastanak je <time:2026-12-01T15:00:00+01:00>.",
  `Poveznice: tema #**${channel}>plan sprinta**, kanal #**${channel}**, [Kloki](https://dev.kloki.app/app/core/my-panel), [Zulip pomoć](https://zulip.com/help/) i mail@example.com.`,
  "Formula u retku $$ e^{i\\pi} + 1 = 0 $$ i kao blok:\n```math\n\\int_0^1 x^2 \\, dx = \\frac{1}{3}\n```",
];

const main = async () => {
  const { realm, userId, auth } = await signIn();
  const get = (path) =>
    fetch(`${realm}/api/v1${path}`, { headers: { Authorization: auth } }).then(
      (r) => r.json(),
    );
  const me = await get("/users/me");
  const { subscriptions } = await get("/users/me/subscriptions");
  const channel = subscriptions[0]?.name ?? "general";

  for (const content of messages(me.full_name, channel)) {
    const response = await fetch(`${realm}/api/v1/messages`, {
      method: "POST",
      headers: { ...form, Authorization: auth },
      body: new URLSearchParams({
        type: "direct",
        to: JSON.stringify([userId]),
        content,
      }),
    });
    if (!response.ok) {
      throw new Error(`${response.status} ${await response.text()}`);
    }
  }
  console.log(`Sent to the DM with yourself on ${realm}.`);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
