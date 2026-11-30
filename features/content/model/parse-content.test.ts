import assert from "node:assert/strict";
import { describe, test } from "node:test";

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

test("link, entities", () => {
  assert.deepEqual(
    parseContent('<p><a href="https://kloki.app/x?a=1&amp;b=2">doc</a></p>'),
    [
      {
        kind: "paragraph",
        children: [
          {
            kind: "link",
            href: "https://kloki.app/x?a=1&b=2",
            children: [{ kind: "text", text: "doc" }],
          },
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
      '<div class="widget"><p>hidden</p></div><p><time datetime="x">noon</time> <kbd>k</kbd></p>',
    ),
    [
      { kind: "unimplementedBlock", text: "hidden" },
      {
        kind: "paragraph",
        children: [
          { kind: "unimplementedInline", text: "noon" },
          { kind: "text", text: " " },
          { kind: "unimplementedInline", text: "k" },
        ],
      },
    ],
  );
});

// From here on the HTML is what real servers sent, as collected in the
// Flutter app's content tests (`test/model/content_test.dart` on `master`).

/** The one inline node of a one-paragraph message. */
const inline = (html: string) => {
  const blocks = parseContent(html);
  assert.equal(blocks.length, 1);
  const [paragraph] = blocks;
  assert.equal(paragraph.kind, "paragraph");
  const children = paragraph.kind === "paragraph" ? paragraph.children : [];
  assert.equal(children.length, 1);
  return children[0];
};

const text = (value: string) => ({ kind: "text", text: value });
const paragraph = (...children: unknown[]) => ({ kind: "paragraph", children });

describe("mentions", () => {
  const mention = (target: unknown, silent: boolean, label: string) => ({
    kind: "mention",
    target,
    silent,
    text: label,
  });
  const cases: [string, string, unknown][] = [
    [
      "a user",
      '<p><span class="user-mention" data-user-id="2187">@Greg Price</span></p>',
      mention({ kind: "user", userId: 2187 }, false, "@Greg Price"),
    ],
    [
      "a user, silently",
      '<p><span class="user-mention silent" data-user-id="2187">Greg Price</span></p>',
      mention({ kind: "user", userId: 2187 }, true, "Greg Price"),
    ],
    [
      "a user, silently, classes the other way round",
      '<p><span class="silent user-mention" data-user-id="2187">Greg Price</span></p>',
      mention({ kind: "user", userId: 2187 }, true, "Greg Price"),
    ],
    [
      "a user by e-mail, as ancient messages have it",
      '<p><span class="user-mention" data-user-email="email@example.com">@Greg Price</span></p>',
      mention({ kind: "user", userId: null }, false, "@Greg Price"),
    ],
    [
      "a group",
      '<p><span class="user-group-mention" data-user-group-id="186">@test-empty</span></p>',
      mention({ kind: "group", groupId: 186 }, false, "@test-empty"),
    ],
    [
      "a group, silently",
      '<p><span class="silent user-group-mention" data-user-group-id="186">test-empty</span></p>',
      mention({ kind: "group", groupId: 186 }, true, "test-empty"),
    ],
    [
      "everyone in the channel",
      '<p><span class="user-mention channel-wildcard-mention" data-user-id="*">@all</span></p>',
      mention({ kind: "wildcard" }, false, "@all"),
    ],
    [
      "everyone in the channel, silently",
      '<p><span class="silent user-mention channel-wildcard-mention" data-user-id="*">channel</span></p>',
      mention({ kind: "wildcard" }, true, "channel"),
    ],
    [
      "everyone in the channel, the old way",
      '<p><span class="user-mention" data-user-id="*">@channel</span></p>',
      mention({ kind: "wildcard" }, false, "@channel"),
    ],
    [
      "everyone in the topic",
      '<p><span class="topic-mention">@topic</span></p>',
      mention({ kind: "wildcard" }, false, "@topic"),
    ],
    [
      "everyone in the topic, silently",
      '<p><span class="topic-mention silent">topic</span></p>',
      mention({ kind: "wildcard" }, true, "topic"),
    ],
  ];
  for (const [name, html, expected] of cases) {
    test(name, () => assert.deepEqual(inline(html), expected));
  }

  test("a group without its id, or with a class not known, is not a mention", () => {
    assert.deepEqual(
      inline('<p><span class="user-group-mention">@x</span></p>'),
      { kind: "unimplementedInline", text: "@x" },
    );
    assert.deepEqual(
      inline(
        '<p><span class="user-mention shiny" data-user-id="1">@x</span></p>',
      ),
      { kind: "unimplementedInline", text: "@x" },
    );
  });
});

describe("emoji", () => {
  test("Unicode, in either class order", () => {
    for (const cls of ["emoji emoji-1f44d", "emoji-1f44d emoji"]) {
      assert.deepEqual(
        inline(
          `<p><span aria-label="thumbs up" class="${cls}" role="img" title="thumbs up">:thumbs_up:</span></p>`,
        ),
        { kind: "unicodeEmoji", emoji: "\u{1f44d}" },
      );
    }
  });

  test("Unicode, of several code points", () => {
    assert.deepEqual(
      inline(
        '<p><span aria-label="transgender flag" class="emoji emoji-1f3f3-fe0f-200d-26a7-fe0f" role="img" title="transgender flag">:transgender_flag:</span></p>',
      ),
      {
        kind: "unicodeEmoji",
        emoji: "\u{1f3f3}\u{fe0f}\u{200d}\u{26a7}\u{fe0f}",
      },
    );
  });

  test("Unicode written as itself is plain text", () => {
    assert.deepEqual(inline("<p>\u{1fabf}</p>"), text("\u{1fabf}"));
  });

  test("the realm's own, Zulip's extra, and one with a bad URL", () => {
    for (const [src, alt] of [
      ["/user_avatars/2/emoji/images/204.png", ":flutter:"],
      ["/static/generated/emoji/images/emoji/unicode/zulip.png", ":zulip:"],
      ["::not a URL::", ":invalid:"],
    ]) {
      assert.deepEqual(
        inline(
          `<p><img alt="${alt}" class="emoji" src="${src}" title="x"></p>`,
        ),
        { kind: "imageEmoji", src, alt },
      );
    }
  });
});

describe("other inline content", () => {
  test("global time", () => {
    assert.deepEqual(
      inline(
        '<p><time datetime="2024-03-07T23:00:00Z">2024-03-07T15:00:00-08:00</time></p>',
      ),
      { kind: "globalTime", datetime: "2024-03-07T23:00:00Z" },
    );
  });

  test("a link to a message", () => {
    assert.deepEqual(
      inline(
        '<p><a class="message-link" ' +
          'href="/#narrow/channel/378-api-design/topic/notation.20for.20near.20links/near/1972281">' +
          "#api design &gt; notation for near links @ 💬</a></p>",
      ),
      {
        kind: "link",
        href: "/#narrow/channel/378-api-design/topic/notation.20for.20near.20links/near/1972281",
        children: [text("#api design > notation for near links @ 💬")],
      },
    );
  });

  test("audio becomes a link to the file, named by its title or its file", () => {
    const src = "/user_uploads/2/f2/a_WnijOXIeRnI6OSxo9F6gZM/crab-rave.mp3";
    for (const html of [
      `<p><audio controls preload="metadata" src="${src}" title="crab-rave.mp3"></audio></p>`,
      `<p><audio controls preload="metadata" src="${src}"></audio></p>`,
    ]) {
      assert.deepEqual(inline(html), {
        kind: "link",
        href: src,
        children: [text("crab-rave.mp3")],
      });
    }
  });

  test("inline math keeps its TeX", () => {
    assert.deepEqual(
      inline(
        '<p><span class="katex">' +
          '<span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mi>λ</mi></mrow>' +
          '<annotation encoding="application/x-tex"> \\lambda </annotation></semantics></math></span>' +
          '<span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.6944em;"></span><span class="mord mathnormal">λ</span></span></span></span></p>',
      ),
      { kind: "mathInline", tex: "\\lambda" },
    );
  });
});

describe("lists", () => {
  test("an ordered list starts where it says", () => {
    assert.deepEqual(
      parseContent('<ol start="9999">\n<li>first</li>\n<li>second</li>\n</ol>'),
      [
        {
          kind: "list",
          ordered: true,
          start: 9999,
          items: [[paragraph(text("first"))], [paragraph(text("second"))]],
        },
      ],
    );
  });

  test("an item's bare text is a paragraph, beside its blocks", () => {
    assert.deepEqual(
      parseContent(
        "<ul>\n<li>one<br>\nmore\n<ul>\n<li>two</li>\n</ul>\n</li>\n</ul>",
      ),
      [
        {
          kind: "list",
          ordered: false,
          start: 1,
          items: [
            [
              paragraph(text("one"), { kind: "lineBreak" }, text("more")),
              {
                kind: "list",
                ordered: false,
                start: 1,
                items: [[paragraph(text("two"))]],
              },
            ],
          ],
        },
      ],
    );
  });
});

describe("spoilers", () => {
  test("without a header of its own", () => {
    assert.deepEqual(
      parseContent(
        '<div class="spoiler-block"><div class="spoiler-header">\n' +
          '</div><div class="spoiler-content" aria-hidden="true">\n' +
          "<p>hello world</p>\n" +
          "</div></div>",
      ),
      [
        {
          kind: "spoiler",
          header: [],
          content: [paragraph(text("hello world"))],
        },
      ],
    );
  });

  test("with rich content in both parts", () => {
    assert.deepEqual(
      parseContent(
        '<div class="spoiler-block"><div class="spoiler-header">\n' +
          "<ol>\n<li>\n<ul>\n<li>\n<h2>hello</h2>\n</li>\n</ul>\n</li>\n</ol>\n</div>" +
          '<div class="spoiler-content" aria-hidden="true">\n' +
          '<p><em>italic</em> <a href="https://zulip.com/">zulip</a></p>\n' +
          "</div></div>",
      ),
      [
        {
          kind: "spoiler",
          header: [
            {
              kind: "list",
              ordered: true,
              start: 1,
              items: [
                [
                  {
                    kind: "list",
                    ordered: false,
                    start: 1,
                    items: [
                      [
                        {
                          kind: "heading",
                          level: 2,
                          children: [text("hello")],
                        },
                      ],
                    ],
                  },
                ],
              ],
            },
          ],
          content: [
            paragraph(
              { kind: "emphasis", children: [text("italic")] },
              text(" "),
              {
                kind: "link",
                href: "https://zulip.com/",
                children: [text("zulip")],
              },
            ),
          ],
        },
      ],
    );
  });
});

describe("code blocks", () => {
  const code = (html: string) => {
    const [block] = parseContent(html);
    assert.equal(block.kind, "codeBlock");
    return block.kind === "codeBlock" ? block : null;
  };

  test("plain", () => {
    assert.deepEqual(
      code(
        '<div class="codehilite"><pre><span></span><code>verb\natim\n</code></pre></div>',
      ),
      {
        kind: "codeBlock",
        language: null,
        spans: [{ text: "verb\natim", token: null }],
      },
    );
  });

  test("highlighted, over several lines", () => {
    const block = code(
      '<div class="codehilite" data-code-language="Rust"><pre>' +
        '<span></span><code><span class="k">fn</span> <span class="nf">main</span>' +
        '<span class="p">()</span><span class="w"> </span><span class="p">{</span>\n' +
        '<span class="w">    </span><span class="fm">print!</span><span class="p">(</span>' +
        '<span class="s">"Hello "</span><span class="p">);</span>\n\n' +
        '<span class="w">    </span><span class="fm">print!</span><span class="p">(</span>' +
        '<span class="s">"world!</span><span class="se">\\n</span><span class="s">"</span>' +
        '<span class="p">);</span>\n<span class="p">}</span>\n' +
        "</code></pre></div>",
    );
    assert.equal(block?.language, "Rust");
    assert.equal(
      block?.spans.map((span) => span.text).join(""),
      'fn main() {\n    print!("Hello ");\n\n    print!("world!\\n");\n}',
    );
    assert.deepEqual(block?.spans.slice(0, 3), [
      { text: "fn", token: "k" },
      { text: " ", token: null },
      { text: "main", token: "nf" },
    ]);
  });

  test("a span of several classes goes by its first", () => {
    assert.deepEqual(
      code(
        '<div class="codehilite" data-code-language="YAML">' +
          '<pre><span></span><code><span class="p p-Indicator">-</span>' +
          '<span class="w"> </span>' +
          '<span class="l l-Scalar l-Scalar-Plain">item</span>\n' +
          "</code></pre></div>",
      )?.spans,
      [
        { text: "-", token: "p" },
        { text: " ", token: "w" },
        { text: "item", token: "l" },
      ],
    );
  });

  test("highlighted lines keep their tokens", () => {
    assert.deepEqual(
      code(
        '<div class="codehilite"><pre>' +
          "<span></span><code>::markdown hl_lines=&quot;2 4&quot;\n" +
          '<span class="hll"><span class="gh"># he</span>\n' +
          '</span><span class="gu">## llo</span>\n' +
          '<span class="hll"><span class="gu">### world</span>\n' +
          "</span></code></pre></div>",
      )?.spans,
      [
        { text: '::markdown hl_lines="2 4"\n', token: null },
        { text: "# he", token: "gh" },
        { text: "\n", token: null },
        { text: "## llo", token: "gu" },
        { text: "\n", token: null },
        { text: "### world", token: "gu" },
      ],
    );
  });

  test("a token type not known is still code", () => {
    assert.deepEqual(
      code(
        '<div class="codehilite" data-code-language="Dart"><pre>' +
          '<span></span><code><span class="unknown">class</span>' +
          "\n</code></pre></div>",
      )?.spans,
      [{ text: "class", token: "unknown" }],
    );
  });

  test("an ancient block with no body is nothing", () => {
    assert.deepEqual(
      parseContent('<div class="codehilite"><pre></pre></div>'),
      [],
    );
  });

  test("blank text after a block is dropped", () => {
    assert.deepEqual(
      parseContent(
        '<div class="codehilite">' +
          "<pre><span></span><code>code block.\n</code></pre></div>\n\n" +
          "<p>some content</p>",
      ).map((block) => block.kind),
      ["codeBlock", "paragraph"],
    );
  });
});

describe("math blocks", () => {
  const display = (tex: string) =>
    '<span class="katex-display"><span class="katex">' +
    '<span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><mi>x</mi></mrow>' +
    `<annotation encoding="application/x-tex">${tex}</annotation></semantics></math></span>` +
    '<span class="katex-html" aria-hidden="true"><span class="base"><span class="mord mathnormal">x</span></span></span></span></span>';

  test("one formula", () => {
    assert.deepEqual(parseContent(`<p>${display("\\lambda")}</p>`), [
      { kind: "mathBlock", tex: "\\lambda" },
    ]);
  });

  test("several in one paragraph, and in a quote", () => {
    const html = `<p>${display("a")}<br>\n${display("b")}</p>`;
    const expected = [
      { kind: "mathBlock", tex: "a" },
      { kind: "mathBlock", tex: "b" },
    ];
    assert.deepEqual(parseContent(html), expected);
    assert.deepEqual(parseContent(`<blockquote>\n${html}\n</blockquote>`), [
      { kind: "quote", children: expected },
    ]);
  });

  test("text around a formula stays, as paragraphs", () => {
    assert.deepEqual(parseContent(`<p>before${display("a")}after</p>`), [
      paragraph(text("before")),
      { kind: "mathBlock", tex: "a" },
      paragraph(text("after")),
    ]);
  });
});

describe("tables", () => {
  test("columns aligned each its way", () => {
    const [table] = parseContent(
      '<table>\n<thead>\n<tr>\n<th>default-aligned</th>\n<th style="text-align: left;">left-aligned</th>\n<th style="text-align: center;">center-aligned</th>\n<th style="text-align: right;">right-aligned</th>\n</tr>\n</thead>\n' +
        '<tbody>\n<tr>\n<td>text</td>\n<td style="text-align: left;">text</td>\n<td style="text-align: center;">text</td>\n<td style="text-align: right;">text</td>\n</tr>\n' +
        "</tbody>\n</table>",
    );
    assert.deepEqual(
      table.kind === "table" &&
        table.rows.map((row) => [
          row.header,
          row.cells.map((cell) => cell.align),
        ]),
      [
        [true, [null, "left", "center", "right"]],
        [false, [null, "left", "center", "right"]],
      ],
    );
  });

  test("a body row with an empty cell", () => {
    assert.deepEqual(
      parseContent(
        "<table>\n<thead>\n<tr>\n<th>table</th>\n</tr>\n</thead>\n" +
          "<tbody>\n<tr>\n<td></td>\n</tr>\n</tbody>\n</table>",
      ),
      [
        {
          kind: "table",
          rows: [
            {
              header: true,
              cells: [{ children: [text("table")], align: null }],
            },
            { header: false, cells: [{ children: [], align: null }] },
          ],
        },
      ],
    );
  });
});

test("a rule between paragraphs", () => {
  assert.deepEqual(
    parseContent("<p>a</p>\n<hr>\n<p>b</p>").map((block) => block.kind),
    ["paragraph", "rule", "paragraph"],
  );
});

test("a line break in the HTML itself is only white space", () => {
  assert.deepEqual(parseContent("<p>one\ntwo<br>\nthree <em>four\n</em></p>"), [
    paragraph(text("one two"), { kind: "lineBreak" }, text("three "), {
      kind: "emphasis",
      children: [text("four ")],
    }),
  ]);
});
