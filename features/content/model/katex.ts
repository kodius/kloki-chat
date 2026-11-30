/**
 * KaTeX's HTML as a tree to lay out natively.
 *
 * The server renders a formula with KaTeX and sends its HTML: nested spans
 * whose classes pick fonts and sizes, and whose inline styles (in em) place
 * things. This reads the part of that this app knows how to draw. Anything
 * else makes the whole formula unparsed (null), and it is shown as its TeX
 * source instead: a formula drawn partly right is worse than one not drawn.
 *
 * The supported set is the Flutter app's (`lib/model/katex.dart`).
 */

/** htmlparser2's node, as far as this looks at it. */
export type KatexDom = {
  type: string;
  name?: string;
  data?: string;
  attribs?: Record<string, string>;
  children?: KatexDom[];
};

export type KatexStyles = {
  widthEm?: number;
  heightEm?: number;
  fontFamily?: string;
  /** Relative to the font size around the span. */
  fontSizeEm?: number;
  bold?: boolean;
  /** False is "upright", which differs from not saying. */
  italic?: boolean;
  textAlign?: "left";
  /** With `position: relative`: moved down by this, taking no room for it. */
  topEm?: number;
  marginLeftEm?: number;
  marginRightEm?: number;
  color?: string;
};

export type KatexSpan = {
  kind: "span";
  styles: KatexStyles;
  /** A span holds text, or other nodes. */
  text: string | null;
  nodes: KatexNode[] | null;
};

export type KatexVlistRow = {
  /**
   * Where the row's baseline is, down from the list's own baseline (so
   * mostly negative, for what is raised).
   */
  baselineOffsetEm: number;
  /**
   * The height of the row's strut: nothing in the row rises higher than this
   * above its baseline.
   */
  strutHeightEm: number;
  node: KatexSpan;
};

export type KatexNode =
  | KatexSpan
  /** Sets how far its line reaches above and below the baseline. */
  | { kind: "strut"; heightEm: number; verticalAlignEm: number | null }
  /**
   * Rows placed one above another, each at its own height: superscripts,
   * subscripts, raised boxes.
   */
  | {
      kind: "vlist";
      /** How far the list reaches above and below its baseline. */
      heightEm: number;
      depthEm: number;
      rows: KatexVlistRow[];
    }
  /** What follows, pulled left over what came before. */
  | { kind: "negativeMargin"; leftOffsetEm: number; nodes: KatexNode[] };

class Unsupported extends Error {}

const fail = (what: string): never => {
  throw new Unsupported(what);
};

const isSpan = (node: KatexDom): boolean =>
  node.type === "tag" && node.name === "span";

const classList = (node: KatexDom): string[] =>
  (node.attribs?.class ?? "").split(" ").filter(Boolean);

const className = (node: KatexDom): string => node.attribs?.class ?? "";

/** `height:1em;top:-2em;` as a map; null without a style attribute. */
const parseInlineStyles = (node: KatexDom): Map<string, string> | null => {
  const style = node.attribs?.style;
  if (style === undefined) return null;
  const styles = new Map<string, string>();
  for (const declaration of style.split(";")) {
    if (declaration.trim() === "") continue;
    const colon = declaration.indexOf(":");
    if (colon === -1) fail(`inline CSS: ${declaration}`);
    const property = declaration.slice(0, colon).trim();
    if (styles.has(property))
      fail(`duplicate inline CSS property: ${property}`);
    styles.set(property, declaration.slice(colon + 1).trim());
  }
  return styles;
};

const EM = /^-?(?:\d+\.?\d*|\.\d+)em$/;

/** Takes a length in em out of the styles; fails on any other unit. */
const takeEm = (
  styles: Map<string, string> | null,
  property: string,
): number | undefined => {
  const value = styles?.get(property);
  if (value === undefined) return undefined;
  styles?.delete(property);
  if (!EM.test(value)) fail(`${property}: ${value}`);
  return Number(value.slice(0, -2));
};

const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const NAMED_COLOR = /^[a-z]+$/i;

const takeColor = (styles: Map<string, string> | null): string | undefined => {
  const value = styles?.get("color");
  if (value === undefined) return undefined;
  styles?.delete("color");
  // A name is left to the platform, which knows CSS's.
  if (!HEX_COLOR.test(value) && !NAMED_COLOR.test(value))
    fail(`color: ${value}`);
  return value;
};

/** Font size steps, `size1` to `size11`. */
const SIZES = [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.2, 1.44, 1.728, 2.074, 2.488];

const DELIMITER_FONTS: Record<string, string> = {
  size1: "KaTeX_Size1",
  size2: "KaTeX_Size2",
  size3: "KaTeX_Size3",
  size4: "KaTeX_Size4",
};

const OPERATOR_FONTS: Record<string, string> = {
  "small-op": "KaTeX_Size1",
  "large-op": "KaTeX_Size2",
};

/** What each class a span may carry says about its text. */
const CLASS_STYLES: Record<string, KatexStyles> = {
  textbf: { bold: true },
  textit: { italic: true },
  textrm: { fontFamily: "KaTeX_Main" },
  texttt: { fontFamily: "KaTeX_Typewriter" },
  mathnormal: { fontFamily: "KaTeX_Math", italic: true },
  mathit: { fontFamily: "KaTeX_Main", italic: true },
  mathrm: { italic: false },
  mathbf: { fontFamily: "KaTeX_Main", bold: true },
  boldsymbol: { fontFamily: "KaTeX_Math", bold: true, italic: true },
  amsrm: { fontFamily: "KaTeX_AMS" },
  mathbb: { fontFamily: "KaTeX_AMS" },
  textbb: { fontFamily: "KaTeX_AMS" },
  mathcal: { fontFamily: "KaTeX_Caligraphic" },
  mathfrak: { fontFamily: "KaTeX_Fraktur" },
  textfrak: { fontFamily: "KaTeX_Fraktur" },
  mathboldfrak: { fontFamily: "KaTeX_Fraktur", bold: true },
  textboldfrak: { fontFamily: "KaTeX_Fraktur", bold: true },
  mathtt: { fontFamily: "KaTeX_Typewriter" },
  mathscr: { fontFamily: "KaTeX_Script" },
  textscr: { fontFamily: "KaTeX_Script" },
  mathsf: { fontFamily: "KaTeX_SansSerif" },
  textsf: { fontFamily: "KaTeX_SansSerif" },
  mathboldsf: { fontFamily: "KaTeX_SansSerif", bold: true },
  textboldsf: { fontFamily: "KaTeX_SansSerif", bold: true },
  mathsfit: { fontFamily: "KaTeX_SansSerif", italic: true },
  mathitsf: { fontFamily: "KaTeX_SansSerif", italic: true },
  textitsf: { fontFamily: "KaTeX_SansSerif", italic: true },
  mainrm: { fontFamily: "KaTeX_Main", italic: false },
  msupsub: { textAlign: "left" },
  nulldelimiter: { widthEm: 0.12 },
};

/** Classes that only say what a span is, and change nothing drawn. */
const PLAIN_CLASSES = new Set([
  "base",
  "mspace",
  "mord",
  "mopen",
  "mtight",
  "text",
  "mrel",
  "mop",
  "mclose",
  "minner",
  "mbin",
  "mpunct",
  "nobreak",
  "allowbreak",
  "mathdefault",
]);

const parseStrut = (node: KatexDom): KatexNode => {
  if ((node.children ?? []).length > 0) fail("a strut with content");
  const styles = parseInlineStyles(node);
  const heightEm = takeEm(styles, "height");
  if (heightEm === undefined) return fail("a strut without a height");
  const verticalAlignEm = takeEm(styles, "vertical-align") ?? null;
  if (styles && styles.size > 0) fail("a strut with other styles");
  return { kind: "strut", heightEm, verticalAlignEm };
};

/** The one child of `node` that is a span with exactly this class. */
const onlySpan = (node: KatexDom, cls: string): KatexDom => {
  const children = node.children ?? [];
  const [child] = children;
  if (children.length !== 1 || !isSpan(child) || className(child) !== cls) {
    return fail(`expected one span.${cls}`);
  }
  return child;
};

/** A `vlist`'s own height, which is all its style may say. */
const vlistHeight = (vlist: KatexDom): number => {
  const styles = parseInlineStyles(vlist);
  const heightEm = takeEm(styles, "height");
  if (styles && styles.size > 0) fail("a vlist with other styles");
  return heightEm ?? 0;
};

const parseVlist = (table: KatexDom): KatexNode => {
  if (table.attribs?.style !== undefined) fail("a styled vlist-t");
  const tableRows = table.children ?? [];
  const hasDepth = className(table) === "vlist-t vlist-t2";
  if (tableRows.length !== (hasDepth ? 2 : 1)) fail("vlist-t rows");
  if (!tableRows.every((row) => isSpan(row) && className(row) === "vlist-r")) {
    fail("vlist-t rows");
  }
  if (tableRows.some((row) => row.attribs?.style !== undefined)) {
    fail("a styled vlist-r");
  }

  // With a depth, the first row has a second cell that only holds a zero-width
  // space, and the second row holds one empty cell as tall as the depth.
  const [first, second] = tableRows;
  const vlist = (first.children ?? [])[0];
  if (!vlist || !isSpan(vlist) || className(vlist) !== "vlist") {
    return fail("vlist-r without a vlist");
  }
  let depthEm = 0;
  if (hasDepth) {
    const depthStrut = onlySpan(second, "vlist");
    const inner = depthStrut.children ?? [];
    if (
      inner.length !== 1 ||
      !isSpan(inner[0]) ||
      className(inner[0]) !== "" ||
      (inner[0].children ?? []).length > 0
    ) {
      fail("the depth row of a vlist");
    }
    depthEm = vlistHeight(depthStrut);
  }

  const rows: KatexVlistRow[] = [];
  for (const inner of vlist.children ?? []) {
    if (!isSpan(inner) || className(inner) !== "") fail("a vlist row");
    const [pstrut, ...rest] = inner.children ?? [];
    if (!pstrut || !isSpan(pstrut) || className(pstrut) !== "pstrut") {
      fail("a vlist row without its strut");
    }
    const styles = parseInlineStyles(inner);
    if (!styles) fail("a vlist row without styles");
    const marginLeftEm = takeEm(styles, "margin-left");
    const marginRightEm = takeEm(styles, "margin-right");
    if (marginRightEm !== undefined && marginRightEm < 0) {
      fail("a vlist row with a negative right margin");
    }
    const topEm = takeEm(styles, "top") ?? 0;
    if (styles && styles.size > 0) fail("a vlist row with other styles");

    const strutStyles = parseInlineStyles(pstrut);
    const strutHeightEm = takeEm(strutStyles, "height");
    if (strutHeightEm === undefined) return fail("a pstrut without a height");
    if (strutStyles && strutStyles.size > 0) fail("a pstrut with other styles");

    const pulledLeft = marginLeftEm !== undefined && marginLeftEm < 0;
    let node: KatexSpan = {
      kind: "span",
      styles: {
        ...(marginLeftEm !== undefined && !pulledLeft ? { marginLeftEm } : {}),
        ...(marginRightEm !== undefined ? { marginRightEm } : {}),
      },
      text: null,
      nodes: parseChildSpans(rest),
    };
    if (pulledLeft) {
      node = {
        kind: "span",
        styles: {},
        text: null,
        nodes: [
          {
            kind: "negativeMargin",
            leftOffsetEm: marginLeftEm as number,
            nodes: [node],
          },
        ],
      };
    }
    rows.push({ baselineOffsetEm: topEm + strutHeightEm, strutHeightEm, node });
  }
  return { kind: "vlist", heightEm: vlistHeight(vlist), depthEm, rows };
};

const parseGenericSpan = (node: KatexDom): KatexSpan => {
  const classes = classList(node);
  const styles: KatexStyles = {};
  for (let index = 0; index < classes.length;) {
    const cls = classes[index++];
    if (PLAIN_CLASSES.has(cls)) continue;
    const known = CLASS_STYLES[cls];
    if (known) {
      Object.assign(styles, known);
      continue;
    }
    switch (cls) {
      case "sizing":
      case "fontsize-ensurer": {
        // Followed by `reset-sizeN sizeM`: from step N to step M.
        const from = /^reset-size(\d\d?)$/.exec(classes[index++] ?? "");
        const to = /^size(\d\d?)$/.exec(classes[index++] ?? "");
        const fromSize = from && SIZES[Number(from[1]) - 1];
        const toSize = to && SIZES[Number(to[1]) - 1];
        if (!fromSize || !toSize) return fail(`sizing: ${className(node)}`);
        styles.fontSizeEm = toSize / fromSize;
        break;
      }
      case "delimsizing": {
        const font = DELIMITER_FONTS[classes[index++] ?? ""];
        if (!font) return fail(`delimsizing: ${className(node)}`);
        styles.fontFamily = font;
        break;
      }
      case "op-symbol": {
        const font = OPERATOR_FONTS[classes[index++] ?? ""];
        if (!font) return fail(`op-symbol: ${className(node)}`);
        styles.fontFamily = font;
        break;
      }
      default:
        return fail(`class: ${cls}`);
    }
  }

  const inline = parseInlineStyles(node);
  const take = (key: keyof KatexStyles & `${string}Em`, property: string) => {
    const value = takeEm(inline, property);
    if (value !== undefined) styles[key] = value;
  };
  take("heightEm", "height");
  take("topEm", "top");
  take("marginLeftEm", "margin-left");
  take("marginRightEm", "margin-right");
  const color = takeColor(inline);
  if (color !== undefined) styles.color = color;
  const position = inline?.get("position");
  inline?.delete("position");
  if (position !== undefined && position !== "relative") {
    fail(`position: ${position}`);
  }
  if (inline && inline.size > 0) fail(`inline CSS: ${[...inline.keys()]}`);
  if (styles.topEm !== undefined && position !== "relative") {
    fail("top without position: relative");
  }

  const children = node.children ?? [];
  if (children.length === 1 && children[0].type === "text") {
    return { kind: "span", styles, text: children[0].data ?? "", nodes: null };
  }
  return { kind: "span", styles, text: null, nodes: parseChildSpans(children) };
};

const parseSpan = (node: KatexDom): KatexNode => {
  const cls = className(node);
  if (cls === "strut") return parseStrut(node);
  if (cls === "vlist-t" || cls === "vlist-t vlist-t2") return parseVlist(node);
  return parseGenericSpan(node);
};

/**
 * Sibling spans. A negative margin can't be drawn as one, so it is turned
 * into a node that holds everything after it and pulls that left: a negative
 * right margin pulls what follows the span, a negative left margin the span
 * too.
 */
function parseChildSpans(nodes: KatexDom[]): KatexNode[] {
  let result: KatexNode[] = [];
  for (let index = nodes.length - 1; index >= 0; index--) {
    const node = nodes[index];
    if (!isSpan(node)) fail("something other than a span");
    let parsed = parseSpan(node);
    let pullAfter: number | null = null;
    let pullWith: number | null = null;
    if (parsed.kind === "span") {
      const { marginLeftEm, marginRightEm, ...others } = parsed.styles;
      const rest: KatexStyles = others;
      if (marginRightEm !== undefined && marginRightEm < 0) {
        pullAfter = marginRightEm;
      } else if (marginRightEm !== undefined)
        rest.marginRightEm = marginRightEm;
      if (marginLeftEm !== undefined && marginLeftEm < 0) {
        pullWith = marginLeftEm;
      } else if (marginLeftEm !== undefined) rest.marginLeftEm = marginLeftEm;
      parsed = { ...parsed, styles: rest };
    }
    if (pullAfter !== null) {
      result = [
        { kind: "negativeMargin", leftOffsetEm: pullAfter, nodes: result },
      ];
    }
    result.unshift(parsed);
    if (pullWith !== null) {
      result = [
        { kind: "negativeMargin", leftOffsetEm: pullWith, nodes: result },
      ];
    }
  }
  return result;
}

/**
 * The nodes of a `span.katex-html`; null when it holds anything this app
 * can't draw.
 */
export const parseKatexHtml = (element: KatexDom): KatexNode[] | null => {
  try {
    return parseChildSpans(element.children ?? []);
  } catch (error) {
    if (error instanceof Unsupported) return null;
    throw error;
  }
};

/** Why `parseKatexHtml` gave up, for tests and for looking into a formula. */
export const katexUnsupportedReason = (element: KatexDom): string | null => {
  try {
    parseChildSpans(element.children ?? []);
    return null;
  } catch (error) {
    if (error instanceof Unsupported) return error.message;
    throw error;
  }
};

/**
 * How far a formula reaches above and below its baseline, in em: what its
 * struts say. Each top-level span of a formula starts with one.
 */
export const katexExtent = (
  nodes: KatexNode[],
): { heightEm: number; depthEm: number } => {
  let heightEm = 0;
  let depthEm = 0;
  for (const base of nodes) {
    if (base.kind !== "span") continue;
    for (const node of base.nodes ?? []) {
      if (node.kind !== "strut") continue;
      const below = -(node.verticalAlignEm ?? 0);
      heightEm = Math.max(heightEm, node.heightEm - below);
      depthEm = Math.max(depthEm, below);
    }
  }
  return { heightEm, depthEm };
};
