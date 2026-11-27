import { parseDocument } from "htmlparser2";

import type { BlockNode, CodeSpan, InlineNode } from "./nodes.ts";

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

const parseInlines = (nodes: Dom[]): InlineNode[] => nodes.flatMap(parseInline);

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
    case "a":
      return [
        {
          kind: "link",
          href: node.attribs?.href ?? "",
          children: parseInlines(children),
        },
      ];
    case "span": {
      if (hasClass(node, "emoji")) {
        const emoji = unicodeEmojiOf(node);
        if (emoji) return [{ kind: "unicodeEmoji", emoji }];
      }
      if (
        hasClass(node, "user-mention") ||
        hasClass(node, "user-group-mention") ||
        hasClass(node, "topic-mention")
      ) {
        const id = Number(node.attribs?.["data-user-id"]);
        return [
          {
            kind: "mention",
            userId: Number.isInteger(id) && id > 0 ? id : null,
            text: textOf(node),
          },
        ];
      }
      break;
    }
    case "img":
      if (hasClass(node, "emoji")) {
        return [
          {
            kind: "imageEmoji",
            src: node.attribs?.src ?? "",
            alt: node.attribs?.alt ?? "",
          },
        ];
      }
      break;
  }
  const text = textOf(node);
  return text ? [{ kind: "unimplementedInline", text }] : [];
};

const parseCodeBlock = (node: Dom): BlockNode => {
  const pre = isTag(node, "pre")
    ? node
    : (node.children ?? []).find((child) => isTag(child, "pre"));
  const code =
    (pre?.children ?? []).find((child) => isTag(child, "code")) ?? pre;
  const spans: CodeSpan[] = [];
  for (const child of code?.children ?? []) {
    const text = textOf(child);
    if (!text) continue;
    spans.push({
      text,
      token: isTag(child, "span") ? (classes(child)[0] ?? null) : null,
    });
  }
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

const parseListItem = (node: Dom): BlockNode[] => {
  // An item holds either blocks, or bare inline content.
  const children = node.children ?? [];
  const hasBlock = children.some(
    (child) => isTag(child) && BLOCK_TAGS.has(child.name ?? ""),
  );
  if (hasBlock) return parseBlocks(children);
  const inlines = parseInlines(children);
  return inlines.length ? [{ kind: "paragraph", children: inlines }] : [];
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

const parseBlock = (node: Dom): BlockNode[] => {
  if (node.type === "text") {
    const text = (node.data ?? "").trim();
    return text
      ? [{ kind: "paragraph", children: [{ kind: "text", text }] }]
      : [];
  }
  if (!isTag(node)) return [];
  const children = node.children ?? [];

  switch (node.name) {
    case "p":
      return [{ kind: "paragraph", children: parseInlines(children) }];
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
            .map(parseListItem),
        },
      ];
    case "blockquote":
      return [{ kind: "quote", children: parseBlocks(children) }];
    case "hr":
      return [{ kind: "rule" }];
    case "pre":
      return [parseCodeBlock(node)];
    case "div":
      if (hasClass(node, "codehilite")) return [parseCodeBlock(node)];
      if (hasClass(node, "message_inline_image")) {
        const image = parseImage(node);
        if (image) return [image];
      }
      break;
    case "table": {
      const rows: { header: boolean; cells: InlineNode[][] }[] = [];
      const visit = (parent: Dom) => {
        for (const child of parent.children ?? []) {
          if (isTag(child, "tr")) {
            const cells = (child.children ?? []).filter(
              (cell) => isTag(cell, "th") || isTag(cell, "td"),
            );
            rows.push({
              header: cells.some((cell) => cell.name === "th"),
              cells: cells.map((cell) => parseInlines(cell.children ?? [])),
            });
          } else if (isTag(child)) visit(child);
        }
      };
      visit(node);
      return [{ kind: "table", rows }];
    }
  }
  const text = textOf(node).trim();
  return text ? [{ kind: "unimplementedBlock", text }] : [];
};

const parseBlocks = (nodes: Dom[]): BlockNode[] => nodes.flatMap(parseBlock);

/** A message's rendered HTML as a tree of content nodes. */
export const parseContent = (html: string): BlockNode[] =>
  parseBlocks(parseDocument(html).children as unknown as Dom[]);
