import { parseDocument } from "htmlparser2";

import type {
  BlockNode,
  CodeSpan,
  InlineNode,
  MentionTarget,
  TableCell,
  TextAlign,
} from "./nodes.ts";

/** htmlparser2's node, as far as this parser looks at it. */
type Dom = {
  type: string;
  name?: string;
  data?: string;
  attribs?: Record<string, string>;
  children?: Dom[];
};

const isTag = (node: Dom, name?: string): boolean =>
  node.type === "tag" && (name === undefined || node.name === name);

const classes = (node: Dom): string[] =>
  (node.attribs?.class ?? "").split(/\s+/).filter(Boolean);

const hasClass = (node: Dom, name: string): boolean =>
  classes(node).includes(name);

const textOf = (node: Dom): string =>
  node.type === "text"
    ? (node.data ?? "")
    : (node.children ?? []).map(textOf).join("");

const find = (node: Dom, test: (node: Dom) => boolean): Dom | null => {
  for (const child of node.children ?? []) {
    if (test(child)) return child;
    const inside = find(child, test);
    if (inside) return inside;
  }
  return null;
};

/** `emoji-1f1ed-1f1f7` → the emoji those code points spell. */
const unicodeEmojiOf = (node: Dom): string | null => {
  const name = classes(node).find((value) =>
    /^emoji-[0-9a-f]+(-[0-9a-f]+)*$/.test(value),
  );
  if (!name) return null;
  const points = name
    .slice("emoji-".length)
    .split("-")
    .map((hex) => parseInt(hex, 16));
  try {
    return String.fromCodePoint(...points);
  } catch {
    return null;
  }
};

const MENTION_CLASSES = ["user-mention", "user-group-mention", "topic-mention"];

const parseMention = (node: Dom): InlineNode | null => {
  const own = classes(node);
  const wildcardClass = own.includes("channel-wildcard-mention");
  const known = [...MENTION_CLASSES, "channel-wildcard-mention", "silent"];
  if (own.some((name) => !known.includes(name))) return null;

  let target: MentionTarget;
  if (own.includes("user-group-mention")) {
    const groupId = Number(node.attribs?.["data-user-group-id"]);
    if (!Number.isInteger(groupId)) return null;
    target = { kind: "group", groupId };
  } else if (
    own.includes("topic-mention") ||
    wildcardClass ||
    // How a wildcard was marked before it had a class of its own.
    node.attribs?.["data-user-id"] === "*"
  ) {
    target = { kind: "wildcard" };
  } else {
    const userId = Number(node.attribs?.["data-user-id"]);
    target = {
      kind: "user",
      userId: Number.isInteger(userId) && userId > 0 ? userId : null,
    };
  }
  return {
    kind: "mention",
    target,
    silent: own.includes("silent"),
    text: textOf(node),
  };
};

/** The TeX a rendered formula was made from, which KaTeX keeps beside it. */
const texOf = (node: Dom): string | null => {
  const annotation = find(
    node,
    (child) =>
      isTag(child, "annotation") &&
      child.attribs?.encoding === "application/x-tex",
  );
  return annotation ? textOf(annotation).trim() : null;
};

/**
 * Inline content. A line break in the HTML's own text is white space, as in
 * a browser: only `<br>` breaks a line, and what follows one starts clean.
 */
const parseInlines = (nodes: Dom[]): InlineNode[] => {
  const inlines = nodes.flatMap(parseInline);
  const kept: InlineNode[] = [];
  for (const node of inlines) {
    if (node.kind !== "text") {
      kept.push(node);
      continue;
    }
    let text = node.text.replace(/[ \t]*\n[ \t]*/g, " ");
    if (kept[kept.length - 1]?.kind === "lineBreak") {
      text = text.replace(/^ +/, "");
    }
    if (text !== "") kept.push({ kind: "text", text });
  }
  return kept;
};

const parseInline = (node: Dom): InlineNode[] => {
  if (node.type === "text") {
    return node.data ? [{ kind: "text", text: node.data }] : [];
  }
  if (!isTag(node)) return [];
  const children = node.children ?? [];

  switch (node.name) {
    case "br":
      return [{ kind: "lineBreak" }];
    case "strong":
      return [{ kind: "strong", children: parseInlines(children) }];
    case "em":
      return [{ kind: "emphasis", children: parseInlines(children) }];
    case "del":
      return [{ kind: "deleted", children: parseInlines(children) }];
    case "code":
      return [{ kind: "inlineCode", text: textOf(node) }];
    case "a": {
      const href = node.attribs?.href;
      if (href === undefined) break;
      return [{ kind: "link", href, children: parseInlines(children) }];
    }
    case "span": {
      if (hasClass(node, "emoji")) {
        const emoji = unicodeEmojiOf(node);
        if (emoji) return [{ kind: "unicodeEmoji", emoji }];
        break;
      }
      if (MENTION_CLASSES.some((name) => hasClass(node, name))) {
        const mention = parseMention(node);
        if (mention) return [mention];
        break;
      }
      if (hasClass(node, "katex")) {
        const tex = texOf(node);
        if (tex !== null) return [{ kind: "mathInline", tex }];
      }
      break;
    }
    case "img": {
      const { src, alt } = node.attribs ?? {};
      if (hasClass(node, "emoji") && src !== undefined && alt !== undefined) {
        return [{ kind: "imageEmoji", src, alt }];
      }
      break;
    }
    case "time": {
      const datetime = node.attribs?.datetime ?? "";
      // The server always writes UTC, with a Z.
      if (datetime.endsWith("Z") && !Number.isNaN(Date.parse(datetime))) {
        return [{ kind: "globalTime", datetime }];
      }
      break;
    }
    case "audio": {
      // No player yet: a link to the file, named as the player would be.
      const src = node.attribs?.src;
      if (src === undefined) break;
      const title =
        node.attribs?.title ||
        decodeURIComponentSafe(src.split("/").pop() ?? "") ||
        src;
      return [
        { kind: "link", href: src, children: [{ kind: "text", text: title }] },
      ];
    }
  }
  const text = textOf(node);
  return text ? [{ kind: "unimplementedInline", text }] : [];
};

const decodeURIComponentSafe = (value: string): string => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

const parseCodeBlock = (node: Dom): BlockNode | null => {
  const pre = isTag(node, "pre")
    ? node
    : (node.children ?? []).find((child) => isTag(child, "pre"));
  const code = (pre?.children ?? []).find((child) => isTag(child, "code"));
  if (!code) return null;

  const spans: CodeSpan[] = [];
  const visit = (parent: Dom) => {
    for (const child of parent.children ?? []) {
      if (child.type === "text") {
        if (child.data) spans.push({ text: child.data, token: null });
      } else if (isTag(child, "span")) {
        // A span of spans marks highlighted lines; its tokens are inside.
        if ((child.children ?? []).some((inner) => isTag(inner))) visit(child);
        else {
          const text = textOf(child);
          if (text) spans.push({ text, token: classes(child)[0] ?? null });
        }
      } else {
        const text = textOf(child);
        if (text) spans.push({ text, token: null });
      }
    }
  };
  visit(code);
  // The server ends every block with a newline nobody wants drawn.
  const last = spans[spans.length - 1];
  if (last) last.text = last.text.replace(/\n$/, "");
  return {
    kind: "codeBlock",
    language: node.attribs?.["data-code-language"] ?? null,
    spans: spans.filter((span) => span.text),
  };
};

const parseImage = (node: Dom): BlockNode | null => {
  const link = (node.children ?? []).find((child) => isTag(child, "a"));
  const image = (link?.children ?? []).find((child) => isTag(child, "img"));
  if (!link || !image) return null;
  const size = /^(\d+)x(\d+)$/.exec(
    image.attribs?.["data-original-dimensions"] ?? "",
  );
  return {
    kind: "image",
    href: link.attribs?.href ?? "",
    src: image.attribs?.src ?? "",
    width: size ? Number(size[1]) : null,
    height: size ? Number(size[2]) : null,
  };
};

const parseSpoiler = (node: Dom): BlockNode | null => {
  const parts = (node.children ?? []).filter((child) => isTag(child));
  const [header, content] = parts;
  if (
    parts.length !== 2 ||
    !hasClass(header, "spoiler-header") ||
    !hasClass(content, "spoiler-content")
  ) {
    return null;
  }
  return {
    kind: "spoiler",
    header: parseBlocks(header.children ?? []),
    content: parseBlocks(content.children ?? []),
  };
};

const ALIGNMENTS: Record<string, TextAlign> = {
  "text-align: left;": "left",
  "text-align: center;": "center",
  "text-align: right;": "right",
};

const parseTable = (node: Dom): BlockNode => {
  const rows: { header: boolean; cells: TableCell[] }[] = [];
  const visit = (parent: Dom) => {
    for (const child of parent.children ?? []) {
      if (isTag(child, "tr")) {
        const cells = (child.children ?? []).filter(
          (cell) => isTag(cell, "th") || isTag(cell, "td"),
        );
        rows.push({
          header: cells.some((cell) => cell.name === "th"),
          cells: cells.map((cell) => ({
            children: parseInlines(cell.children ?? []),
            align: ALIGNMENTS[cell.attribs?.style ?? ""] ?? null,
          })),
        });
      } else if (isTag(child)) visit(child);
    }
  };
  visit(node);
  return { kind: "table", rows };
};

/**
 * A paragraph's children. Displayed formulas come inside a `<p>`, though
 * each is a block of its own: the paragraph is split around them.
 */
const parseParagraph = (children: Dom[]): BlockNode[] => {
  const isDisplayMath = (child: Dom) =>
    isTag(child, "span") && hasClass(child, "katex-display");
  if (!children.some(isDisplayMath)) {
    return [{ kind: "paragraph", children: parseInlines(children) }];
  }
  const blocks: BlockNode[] = [];
  let run: Dom[] = [];
  const flush = () => {
    // The line breaks and white space between formulas separate nothing
    // that being blocks doesn't separate already.
    const inlines = parseInlines(run);
    const blank = (node: InlineNode | undefined) =>
      node?.kind === "lineBreak" ||
      (node?.kind === "text" && node.text.trim() === "");
    while (inlines.length > 0 && blank(inlines[0])) inlines.shift();
    while (inlines.length > 0 && blank(inlines[inlines.length - 1])) {
      inlines.pop();
    }
    if (inlines.length > 0) {
      blocks.push({ kind: "paragraph", children: inlines });
    }
    run = [];
  };
  for (const child of children) {
    if (!isDisplayMath(child)) {
      run.push(child);
      continue;
    }
    flush();
    const tex = texOf(child);
    blocks.push(
      tex !== null
        ? { kind: "mathBlock", tex }
        : { kind: "unimplementedBlock", text: textOf(child) },
    );
  }
  flush();
  return blocks;
};

const BLOCK_TAGS = new Set([
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "ul",
  "ol",
  "blockquote",
  "div",
  "pre",
  "hr",
  "table",
]);

const isBlock = (node: Dom): boolean =>
  isTag(node) && BLOCK_TAGS.has(node.name ?? "");

const parseBlock = (node: Dom): BlockNode[] => {
  const children = node.children ?? [];

  switch (node.name) {
    case "p":
      return parseParagraph(children);
    case "h1":
    case "h2":
    case "h3":
    case "h4":
    case "h5":
    case "h6":
      return [
        {
          kind: "heading",
          level: Number(node.name[1]),
          children: parseInlines(children),
        },
      ];
    case "ul":
    case "ol":
      return [
        {
          kind: "list",
          ordered: node.name === "ol",
          start: Number(node.attribs?.start ?? 1) || 1,
          items: children
            .filter((child) => isTag(child, "li"))
            .map((item) => parseBlocks(item.children ?? [])),
        },
      ];
    case "blockquote":
      return [{ kind: "quote", children: parseBlocks(children) }];
    case "hr":
      return [{ kind: "rule" }];
    case "pre":
    case "div": {
      let parsed: BlockNode | null = null;
      if (node.name === "pre" || hasClass(node, "codehilite")) {
        parsed = parseCodeBlock(node);
      } else if (hasClass(node, "spoiler-block")) {
        parsed = parseSpoiler(node);
      } else if (
        hasClass(node, "message_inline_image") &&
        classes(node).length === 1
      ) {
        parsed = parseImage(node);
      }
      if (parsed) return [parsed];
      break;
    }
    case "table":
      return [parseTable(node)];
  }
  const text = textOf(node).trim();
  return text ? [{ kind: "unimplementedBlock", text }] : [];
};

/**
 * Block content. Inline content found where blocks are expected (the text of
 * a list item, say) becomes a paragraph of its own; white space between
 * blocks is dropped.
 */
const parseBlocks = (nodes: Dom[]): BlockNode[] => {
  const blocks: BlockNode[] = [];
  let run: Dom[] = [];
  const flush = () => {
    const first = run.findIndex((node) => textOf(node).trim() || isTag(node));
    if (first !== -1) {
      let last = run.length - 1;
      while (!(textOf(run[last]).trim() || isTag(run[last]))) last--;
      const inlines = parseInlines(run.slice(first, last + 1));
      // Trim what the HTML's own line breaks left at the edges.
      const head = inlines[0];
      if (head?.kind === "text") head.text = head.text.replace(/^\s+/, "");
      const tail = inlines[inlines.length - 1];
      if (tail?.kind === "text") tail.text = tail.text.replace(/\s+$/, "");
      const kept = inlines.filter(
        (node) => node.kind !== "text" || node.text !== "",
      );
      if (kept.some((node) => node.kind !== "lineBreak")) {
        blocks.push({ kind: "paragraph", children: kept });
      }
    }
    run = [];
  };
  for (const node of nodes) {
    if (node.type !== "text" && !isTag(node)) continue;
    if (isBlock(node)) {
      flush();
      blocks.push(...parseBlock(node));
    } else {
      run.push(node);
    }
  }
  flush();
  return blocks;
};

/** A message's rendered HTML as a tree of content nodes. */
export const parseContent = (html: string): BlockNode[] =>
  parseBlocks(parseDocument(html).children as unknown as Dom[]);
