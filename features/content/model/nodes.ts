import type { KatexNode } from "./katex.ts";

/**
 * A message's content as a tree, parsed from the HTML the server renders.
 *
 * The same split as HTML has: block nodes stack vertically, inline nodes flow
 * inside a block's text. Anything the parser doesn't know becomes an
 * `unimplemented` node carrying its text, so nothing silently disappears.
 */
export type MentionTarget =
  /** `userId` is null in ancient messages, which named the user by e-mail. */
  | { kind: "user"; userId: number | null }
  | { kind: "group"; groupId: number }
  /** Everyone in the channel, or everyone in the topic. */
  | { kind: "wildcard" };

/** An image as a message carries it: what to draw, and what it stands for. */
export type ContentImage = {
  /**
   * What to draw in the list: the thumbnail when the server made one. Null
   * while the server is still making it (`loading`).
   */
  src: string | null;
  /** The image itself, for opening; null if the message doesn't say. */
  originalSrc: string | null;
  /** Of the original, when the server says. */
  width: number | null;
  height: number | null;
  loading: boolean;
  animated: boolean;
};

export type InlineNode =
  | { kind: "text"; text: string }
  | { kind: "lineBreak" }
  | { kind: "strong"; children: InlineNode[] }
  | { kind: "emphasis"; children: InlineNode[] }
  | { kind: "deleted"; children: InlineNode[] }
  | { kind: "inlineCode"; text: string }
  | { kind: "link"; href: string; children: InlineNode[] }
  | {
      kind: "mention";
      target: MentionTarget;
      /** Written so that it notified no one. */
      silent: boolean;
      text: string;
    }
  | { kind: "unicodeEmoji"; emoji: string }
  | { kind: "imageEmoji"; src: string; alt: string }
  /** A moment, to show in the reader's own time zone. `datetime` is ISO, UTC. */
  | { kind: "globalTime"; datetime: string }
  /**
   * `katex` is the formula laid out, or null when it holds something this
   * app can't draw: then `tex`, its source, is shown.
   */
  | { kind: "mathInline"; tex: string; katex: KatexNode[] | null }
  | { kind: "inlineImage"; image: ContentImage; alt: string | null }
  | { kind: "unimplementedInline"; text: string };

/** `token` is the Pygments class of the span (`k`, `s`, `nf`…), if it has one. */
export type CodeSpan = { text: string; token: string | null };

export type TextAlign = "left" | "center" | "right" | null;

export type TableCell = { children: InlineNode[]; align: TextAlign };

export type BlockNode =
  | { kind: "paragraph"; children: InlineNode[] }
  | { kind: "heading"; level: number; children: InlineNode[] }
  | { kind: "list"; ordered: boolean; start: number; items: BlockNode[][] }
  | { kind: "quote"; children: BlockNode[] }
  /** `header` is empty when the writer gave none. */
  | { kind: "spoiler"; header: BlockNode[]; content: BlockNode[] }
  | { kind: "codeBlock"; language: string | null; spans: CodeSpan[] }
  | { kind: "mathBlock"; tex: string; katex: KatexNode[] | null }
  /** One image preview, or several that came one after another. */
  | { kind: "imageList"; images: ContentImage[] }
  /** A video uploaded to the realm. */
  | { kind: "video"; src: string; title: string | null }
  /** A video on another site (YouTube, Vimeo), as a picture leading to it. */
  | { kind: "embedVideo"; href: string; previewSrc: string }
  | {
      kind: "websitePreview";
      href: string;
      imageSrc: string;
      title: string | null;
      description: string | null;
    }
  | { kind: "rule" }
  | { kind: "table"; rows: { header: boolean; cells: TableCell[] }[] }
  | { kind: "unimplementedBlock"; text: string };
