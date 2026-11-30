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
  | { kind: "mathInline"; tex: string }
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
  | { kind: "mathBlock"; tex: string }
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
  | { kind: "table"; rows: { header: boolean; cells: TableCell[] }[] }
  | { kind: "unimplementedBlock"; text: string };
