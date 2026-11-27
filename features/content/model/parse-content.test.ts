import assert from "node:assert/strict";
import { test } from "node:test";

import { parseContent } from "./parse-content.ts";

test("paragraph with inline formatting", () => {
  assert.deepEqual(
    parseContent(
      "<p>a <strong>b</strong> <em>c</em> <del>d</del> <code>e()</code><br>f</p>",
    ),
    [
      {
        kind: "paragraph",
        children: [
          { kind: "text", text: "a " },
          { kind: "strong", children: [{ kind: "text", text: "b" }] },
          { kind: "text", text: " " },
          { kind: "emphasis", children: [{ kind: "text", text: "c" }] },
          { kind: "text", text: " " },
          { kind: "deleted", children: [{ kind: "text", text: "d" }] },
          { kind: "text", text: " " },
          { kind: "inlineCode", text: "e()" },
          { kind: "lineBreak" },
          { kind: "text", text: "f" },
        ],
      },
    ],
  );
});

test("link, mention, entities", () => {
  assert.deepEqual(
    parseContent(
      '<p><a href="https://kloki.app/x?a=1&amp;b=2">doc</a> <span class="user-mention" data-user-id="7">@Dino</span></p>',
    ),
    [
      {
        kind: "paragraph",
        children: [
          {
            kind: "link",
            href: "https://kloki.app/x?a=1&b=2",
            children: [{ kind: "text", text: "doc" }],
          },
          { kind: "text", text: " " },
          { kind: "mention", userId: 7, text: "@Dino" },
        ],
      },
    ],
  );
});

test("unicode emoji, including several code points; image emoji", () => {
  assert.deepEqual(
    parseContent(
      '<p><span aria-label="fire" class="emoji emoji-1f525" role="img" title="fire">:fire:</span>' +
        '<span class="emoji emoji-1f1ed-1f1f7" role="img">:croatia:</span>' +
        '<img alt=":kloki:" class="emoji" src="/user_avatars/2/emoji/images/1.png" title="kloki"></p>',
    ),
    [
      {
        kind: "paragraph",
        children: [
          { kind: "unicodeEmoji", emoji: "🔥" },
          { kind: "unicodeEmoji", emoji: "🇭🇷" },
          {
            kind: "imageEmoji",
            src: "/user_avatars/2/emoji/images/1.png",
            alt: ":kloki:",
          },
        ],
      },
    ],
  );
});

test("code block with highlight spans", () => {
  assert.deepEqual(
    parseContent(
      '<div class="codehilite" data-code-language="ts"><pre><span></span><code><span class="kd">const</span> x\n</code></pre></div>',
    ),
    [
      {
        kind: "codeBlock",
        language: "ts",
        spans: [
          { text: "const", token: "kd" },
          { text: " x", token: null },
        ],
      },
    ],
  );
});

test("quote, lists, heading, rule", () => {
  const blocks = parseContent(
    "<blockquote>\n<p>q</p>\n</blockquote>\n<ul>\n<li>a</li>\n<li><p>b</p>\n<ul><li>c</li></ul></li>\n</ul>\n" +
      '<ol start="3">\n<li>x</li>\n</ol>\n<h2>T</h2>\n<hr>',
  );
  assert.deepEqual(
    blocks.map((block) => block.kind),
    ["quote", "list", "list", "heading", "rule"],
  );
  const [quote, ul, ol] = blocks;
  assert.deepEqual(quote, {
    kind: "quote",
    children: [{ kind: "paragraph", children: [{ kind: "text", text: "q" }] }],
  });
  assert.equal(ul.kind === "list" && ul.items.length, 2);
  assert.deepEqual(
    ul.kind === "list" && ul.items[1].map((block) => block.kind),
    ["paragraph", "list"],
  );
  assert.equal(ol.kind === "list" && ol.ordered && ol.start, 3);
});

test("image preview with thumbnail and size", () => {
  assert.deepEqual(
    parseContent(
      '<div class="message_inline_image"><a href="/user_uploads/2/ab/seed.png" title="seed.png">' +
        '<img data-original-dimensions="1200x800" src="/user_uploads/thumbnail/2/ab/seed.png/840x560.webp"></a></div>',
    ),
    [
      {
        kind: "image",
        href: "/user_uploads/2/ab/seed.png",
        src: "/user_uploads/thumbnail/2/ab/seed.png/840x560.webp",
        width: 1200,
        height: 800,
      },
    ],
  );
});

test("table", () => {
  const [table] = parseContent(
    "<table>\n<thead>\n<tr>\n<th>a</th>\n<th>b</th>\n</tr>\n</thead>\n<tbody>\n<tr>\n<td>1</td>\n<td>2</td>\n</tr>\n</tbody>\n</table>",
  );
  assert.equal(table.kind, "table");
  assert.deepEqual(
    table.kind === "table" &&
      table.rows.map((row) => [row.header, row.cells.length]),
    [
      [true, 2],
      [false, 2],
    ],
  );
});

test("unknown content keeps its text", () => {
  assert.deepEqual(
    parseContent(
      '<div class="spoiler-block"><p>hidden</p></div><p><time datetime="x">noon</time></p>',
    ),
    [
      { kind: "unimplementedBlock", text: "hidden" },
      {
        kind: "paragraph",
        children: [{ kind: "unimplementedInline", text: "noon" }],
      },
    ],
  );
});
