import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";

import { parseDocument } from "htmlparser2";

import {
  katexExtent,
  katexUnsupportedReason,
  parseKatexHtml,
  type KatexDom,
  type KatexNode,
} from "./katex.ts";

/**
 * The HTML of the Flutter app's KaTeX test cases
 * (`test/model/katex_test.dart` on `master`): what real servers sent.
 */
const fixtures: Record<string, string> = JSON.parse(
  readFileSync(new URL("./katex-fixtures.json", import.meta.url), "utf8"),
);

const findByClass = (node: KatexDom, cls: string): KatexDom | null => {
  for (const child of node.children ?? []) {
    if (child.attribs?.class === cls) return child;
    const inside = findByClass(child, cls);
    if (inside) return inside;
  }
  return null;
};

const htmlOf = (html: string): KatexDom => {
  const root = parseDocument(html) as unknown as KatexDom;
  const element = findByClass(root, "katex-html");
  assert.ok(element, "no span.katex-html");
  return element;
};

const parse = (name: string): KatexNode[] => {
  const nodes = parseKatexHtml(htmlOf(fixtures[name]));
  assert.ok(nodes, katexUnsupportedReason(htmlOf(fixtures[name])) ?? "");
  return nodes;
};

/** The children of the formula's one top-level span. */
const base = (name: string): KatexNode[] => {
  const [first] = parse(name);
  assert.equal(first.kind, "span");
  return first.kind === "span" ? (first.nodes ?? []) : [];
};

const span = (
  text: string | null,
  styles: Record<string, unknown> = {},
  nodes: unknown[] | null = null,
) => ({ kind: "span", styles, text, nodes });

test("every fixture is drawn, none falls back", () => {
  for (const name of Object.keys(fixtures)) {
    assert.equal(katexUnsupportedReason(htmlOf(fixtures[name])), null, name);
  }
});

test("font sizes, from one step to another", () => {
  const [strut, ...digits] = base("sizing");
  assert.deepEqual(strut, {
    kind: "strut",
    heightEm: 1.6034,
    verticalAlignEm: null,
  });
  assert.deepEqual(
    digits.map(
      (node) => node.kind === "span" && [node.text, node.styles.fontSizeEm],
    ),
    [
      ["1", 2.488],
      ["2", 2.074],
      ["3", 1.728],
      ["4", 1.44],
      ["5", 1.2],
      ["6", 1],
      ["7", 0.9],
      ["8", 0.8],
      ["9", 0.7],
      ["0", 0.5],
    ],
  );
});

test("a size inside a size is relative to it", () => {
  const sizes: number[] = [];
  const visit = (nodes: KatexNode[]) => {
    for (const node of nodes) {
      if (node.kind !== "span") continue;
      if (node.styles.fontSizeEm !== undefined)
        sizes.push(node.styles.fontSizeEm);
      visit(node.nodes ?? []);
    }
  };
  visit(parse("nestedSizing"));
  assert.deepEqual(sizes, [0.5, 4.976]);
});

test("big delimiters take the font of their size", () => {
  const [strut, open, ...sized] = base("delimsizing");
  assert.deepEqual(strut, {
    kind: "strut",
    heightEm: 3,
    verticalAlignEm: -1.25,
  });
  assert.deepEqual(open, span("⟨"));
  assert.deepEqual(
    sized.map(
      (node) =>
        node.kind === "span" &&
        node.nodes?.[0].kind === "span" &&
        node.nodes[0].styles.fontFamily,
    ),
    ["KaTeX_Size1", "KaTeX_Size2", "KaTeX_Size3", "KaTeX_Size4"],
  );
});

test("spacing is a margin on an empty span", () => {
  const margins = base("spacing")
    .filter((node) => node.kind === "span" && node.text === null)
    .map((node) => node.kind === "span" && node.styles.marginRightEm);
  assert.ok(margins.length > 0);
  assert.ok(
    margins.every((margin) => typeof margin === "number" && margin > 0),
  );
});

describe("vlists", () => {
  const vlistOf = (name: string) => {
    let found: Extract<KatexNode, { kind: "vlist" }> | null = null;
    const visit = (nodes: KatexNode[]) => {
      for (const node of nodes) {
        if (node.kind === "vlist") found ??= node;
        else if (node.kind === "span") visit(node.nodes ?? []);
        else if (node.kind === "negativeMargin") visit(node.nodes);
      }
    };
    visit(parse(name));
    assert.ok(found);
    return found as Extract<KatexNode, { kind: "vlist" }>;
  };
  const near = (actual: number, expected: number) =>
    assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≠ ${expected}`);

  test("a superscript sits above the baseline, and the list has no depth", () => {
    const vlist = vlistOf("vlistSuperscript");
    near(vlist.heightEm, 0.8019);
    assert.equal(vlist.depthEm, 0);
    assert.equal(vlist.rows.length, 1);
    // top: -3.113em under a strut of 2.7em.
    near(vlist.rows[0].baselineOffsetEm, -0.413);
    assert.equal(vlist.rows[0].strutHeightEm, 2.7);
    assert.equal(vlist.rows[0].node.styles.marginRightEm, 0.05);
  });

  test("a subscript sits below it, which gives the list a depth", () => {
    const vlist = vlistOf("vlistSubscript");
    near(vlist.depthEm, 0.15);
    assert.equal(vlist.rows.length, 1);
    assert.ok(vlist.rows[0].baselineOffsetEm > 0);
  });

  test("both: two rows, the subscript first", () => {
    const vlist = vlistOf("vlistSubAndSuperscript");
    assert.equal(vlist.rows.length, 2);
    assert.ok(vlist.rows[0].baselineOffsetEm > 0);
    assert.ok(vlist.rows[1].baselineOffsetEm < 0);
    near(vlist.depthEm, 0.247);
  });

  test("a raised box", () => {
    const vlist = vlistOf("vlistRaisebox");
    near(vlist.rows[0].baselineOffsetEm, -0.25);
  });

  test("a row pulled left holds a negative margin around its content", () => {
    const vlist = vlistOf("vlistNegativeMargin");
    const pulled = vlist.rows.find(
      (row) => row.node.nodes?.[0]?.kind === "negativeMargin",
    );
    assert.ok(pulled);
    const [margin] = pulled.node.nodes ?? [];
    assert.ok(margin.kind === "negativeMargin" && margin.leftOffsetEm < 0);
  });
});

describe("negative margins", () => {
  test("what follows a negative right margin is pulled left", () => {
    const [strut, one, space, rest] = base("negativeMargin");
    assert.equal(strut.kind, "strut");
    assert.deepEqual(one, span("1"));
    // The space itself keeps no margin: its pull is the node after it.
    assert.deepEqual(space, span(null, {}, []));
    assert.deepEqual(rest, {
      kind: "negativeMargin",
      leftOffsetEm: -0.1667,
      nodes: [span("2")],
    });
  });

  test("the KaTeX logo, which pulls several times", () => {
    let count = 0;
    const visit = (nodes: KatexNode[]) => {
      for (const node of nodes) {
        if (node.kind === "negativeMargin") {
          count++;
          visit(node.nodes);
        } else if (node.kind === "span") visit(node.nodes ?? []);
        else if (node.kind === "vlist") {
          visit(node.rows.map((row) => row.node));
        }
      }
    };
    visit(parse("katexLogo"));
    assert.ok(count >= 3, String(count));
  });
});

test("colors: hex, and by name", () => {
  const colored = (name: string) =>
    base(name).find((node) => node.kind === "span" && node.styles.color);
  assert.deepEqual(colored("color"), span("0", { color: "#f00" }));
  assert.equal(
    (colored("textColor") as { styles: { color: string } }).styles.color,
    "red",
  );
  assert.equal(
    (colored("customColorMacro") as { styles: { color: string } }).styles.color,
    "#df0030",
  );
});

test("a null delimiter has a width and nothing in it", () => {
  const [, inner] = base("nulldelimiter");
  assert.ok(inner.kind === "span");
  assert.deepEqual(inner.nodes?.[0], span(null, { widthEm: 0.12 }, []));
});

test("how far a formula reaches is what its struts say", () => {
  assert.deepEqual(katexExtent(parse("delimsizing")), {
    heightEm: 1.75,
    depthEm: 1.25,
  });
  assert.deepEqual(katexExtent(parse("sizing")), {
    heightEm: 1.6034,
    depthEm: 0,
  });
});

describe("what isn't drawn", () => {
  const html = (inner: string) =>
    htmlOf(
      `<span class="katex-html"><span class="base">${inner}</span></span>`,
    );
  const cases: [string, string][] = [
    ["a class not known (a fraction)", '<span class="mord mfrac">x</span>'],
    [
      "a length not in em",
      '<span class="mord" style="margin-right:2px;">x</span>',
    ],
    [
      "a style not known",
      '<span class="mord" style="border-bottom-width:0.04em;">x</span>',
    ],
    [
      "`top` without `position: relative`",
      '<span class="mord" style="top:-1em;">x</span>',
    ],
    [
      "a position other than relative",
      '<span class="mord" style="position:absolute;top:1em;">x</span>',
    ],
    [
      "a strut with something in it",
      '<span class="strut" style="height:1em;">x</span>',
    ],
    ["a strut without a height", '<span class="strut"></span>'],
    ["a sizing without its sizes", '<span class="mord sizing">x</span>'],
    [
      "a delimiter of a size not known",
      '<span class="delimsizing mult">x</span>',
    ],
    ["an element that isn't a span", "<svg></svg>"],
    ["bare text between spans", 'x<span class="mord">y</span>'],
    ["a vlist without rows", '<span class="vlist-t"></span>'],
  ];
  for (const [name, inner] of cases) {
    test(name, () => {
      assert.equal(parseKatexHtml(html(inner)), null);
      assert.notEqual(katexUnsupportedReason(html(inner)), null);
    });
  }
});
