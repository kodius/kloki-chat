import assert from "node:assert/strict";
import { test } from "node:test";

import { htmlToText } from "./html-to-text.ts";

test("paragraphs and line breaks", () => {
  assert.equal(
    htmlToText("<p>One<br>two</p>\n<p>Three</p>"),
    "One\ntwo\n\nThree",
  );
});

test("tags dropped, entities decoded", () => {
  assert.equal(
    htmlToText(
      '<p><strong>Bold</strong> &amp; <a href="x">link</a> &lt;3 &#39;q&#39; &#x1F600;</p>',
    ),
    "Bold & link <3 'q' 😀",
  );
});

test("list items", () => {
  assert.equal(htmlToText("<ul>\n<li>a</li>\n<li>b</li>\n</ul>"), "• a\n\n• b");
});
