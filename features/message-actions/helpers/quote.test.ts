import assert from "node:assert/strict";
import { test } from "node:test";

import { quoteAndReply } from "./quote.ts";

const args = {
  senderName: "Ana Anić",
  senderId: 11,
  link: "https://kodius.chat.kloki.app/#narrow/channel/5-dev/topic/plans/near/42",
};

test("a silent mention, a link and the text in a quote block", () => {
  assert.equal(
    quoteAndReply({ ...args, rawContent: "Idemo u petak." }),
    "@_**Ana Anić|11** [said](https://kodius.chat.kloki.app/#narrow/channel/5-dev/topic/plans/near/42):\n" +
      "```quote\nIdemo u petak.\n```\n",
  );
});

test("a fence longer than any in the text", () => {
  const quoted = quoteAndReply({
    ...args,
    rawContent: "```ts\nconst x = 1;\n```\n",
  });
  assert.ok(quoted.includes("````quote\n```ts\nconst x = 1;\n```\n````\n"));
});
