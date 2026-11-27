/**
 * A message's content as a tree, parsed from the HTML the server renders.
 *
 * The same split as HTML has: block nodes stack vertically, inline nodes flow
 * inside a block's text. Anything the parser doesn't know becomes an
 * `unimplemented` node carrying its text, so nothing silently disappears.
 */
export type InlineNode =
  | { kind: "text"; text: string }
  | { kind: "lineBreak" }
  | { kind: "strong"; children: InlineNode[] }
  | { kind: "emphasis"; children: InlineNode[] }
  | { kind: "deleted"; children: InlineNode[] }
  | { kind: "inlineCode"; text: string }
  | { kind: "link"; href: string; children: InlineNode[] }
  | { kind: "mention"; userId: number | null; text: string }
  | { kind: "unicodeEmoji"; emoji: string }
  | { kind: "imageEmoji"; src: string; alt: string }
  | { kind: "unimplementedInline"; text: string };

export type CodeSpan = { text: string; token: string | null };

export type BlockNode =
  | { kind: "paragraph"; children: InlineNode[] }
  | { kind: "heading"; level: number; children: InlineNode[] }
  | { kind: "list"; ordered: boolean; start: number; items: BlockNode[][] }
  | { kind: "quote"; children: BlockNode[] }
  | { kind: "codeBlock"; language: string | null; spans: CodeSpan[] }
  | {
      kind: "image";
      /** The full image, for opening. */
      href: string;
      /** What to draw in the list: the thumbnail when the server made one. */
      src: string;
      width: number | null;
      height: number | null;
    }
  | { kind: "rule" }
  | { kind: "table"; rows: { header: boolean; cells: InlineNode[][] }[] }
  | { kind: "unimplementedBlock"; text: string };
