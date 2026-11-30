/**
 * What the user is in the middle of typing that could be completed: a
 * mention (`@na`), an emoji (`:smi`) or a channel link (`#gen`).
 *
 * `start` is where the syntax begins (the `@`, `:` or `#`); the completion
 * replaces the text from there to the cursor.
 */
export type AutocompleteIntent =
  | { kind: "mention"; query: string; silent: boolean; start: number }
  | { kind: "emoji"; query: string; start: number }
  | { kind: "channel"; query: string; start: number };

// Written without `\p{…}`: the app's JavaScript engine can't be counted on
// for Unicode property escapes. These cover what people type.
const PUNCTUATION = /[!-/:-@[-`{-~¡-¿‐-‧‰-⁞、-〃〈-】]/;
const WHITESPACE = /\s/;
/** Characters a name in a mention can't hold, the control characters among them. */
const MENTION_EXCLUDED = /[*`\\>"\u0000-\u001f\u007f-\u009f]/;

/** Whether the syntax character may start here: at the start, or after a space or punctuation. */
const canStartAt = (text: string, pos: number): boolean =>
  pos === 0 ||
  WHITESPACE.test(text[pos - 1]) ||
  PUNCTUATION.test(text[pos - 1]);

const isNameChar = (char: string): boolean =>
  char === "_" || (!WHITESPACE.test(char) && !PUNCTUATION.test(char));

const mentionAt = (
  text: string,
  pos: number,
): { query: string; silent: boolean } | null => {
  if (!canStartAt(text, pos)) return null;
  let rest = text.slice(pos + 1);
  const silent = rest.startsWith("_");
  if (silent) rest = rest.slice(1);
  if (rest === "") return { query: "", silent };
  if (WHITESPACE.test(rest[0]) || MENTION_EXCLUDED.test(rest)) return null;
  return { query: rest, silent };
};

const emojiAt = (text: string, pos: number): string | null => {
  if (!canStartAt(text, pos) || text[pos - 1] === ":") return null;
  const rest = text.slice(pos + 1);
  if (rest === "" || rest === "+" || rest === "+1") return rest;
  if (!isNameChar(rest[0])) return null;
  for (const char of rest) {
    if (char !== "-" && !WHITESPACE.test(char) && !isNameChar(char))
      return null;
  }
  // A line break ends it.
  return /[\r\n]/.test(rest) ? null : rest;
};

const channelAt = (text: string, pos: number): string | null => {
  if (!canStartAt(text, pos)) return null;
  if (text[pos - 1] === "#" || text[pos - 1] === "@") return null;
  const rest = text.slice(pos + 1);
  if (/[\r\n]/.test(rest)) return null;
  if (rest.startsWith("**")) {
    // `#**name`, already in link syntax: up to a closing `**`.
    const name = rest.slice(2);
    if (WHITESPACE.test(name[0] ?? "") || name.includes("**")) return null;
    return name;
  }
  if (WHITESPACE.test(rest[0] ?? "")) return null;
  return rest;
};

const intentAt = (text: string, pos: number): AutocompleteIntent | null => {
  switch (text[pos]) {
    case "@": {
      const mention = mentionAt(text, pos);
      return mention && { kind: "mention", ...mention, start: pos };
    }
    case ":": {
      const query = emojiAt(text, pos);
      return query === null ? null : { kind: "emoji", query, start: pos };
    }
    case "#": {
      const query = channelAt(text, pos);
      return query === null ? null : { kind: "channel", query, start: pos };
    }
    default:
      return null;
  }
};

/**
 * The completion the cursor is in, if any. Looks back from the cursor for
 * the nearest syntax character that starts one; `maxLookback` bounds how far
 * (a channel's name can be long, but not without end).
 *
 * With a range selected, the syntax must start inside the selection's end
 * but not inside the selection itself.
 */
export const autocompleteIntent = (
  text: string,
  selection: { start: number; end: number },
  maxLookback = 125,
): AutocompleteIntent | null => {
  if (selection.start > selection.end) return null;
  const earliest = Math.max(0, selection.end - maxLookback);
  if (selection.start < earliest) return null;
  const untilCursor = text.slice(0, selection.end);

  // A syntax start inside the selected range would be half selected.
  for (let pos = selection.end - 1; pos > selection.start; pos--) {
    if (intentAt(untilCursor, pos)) return null;
  }
  for (
    let pos = Math.min(selection.start, selection.end - 1);
    pos >= earliest;
    pos--
  ) {
    const intent = intentAt(untilCursor, pos);
    if (intent) return intent;
  }
  return null;
};

/** The text with the completion in place of the intent, and where the cursor goes. */
export const applyCompletion = (
  text: string,
  selectionEnd: number,
  intent: AutocompleteIntent,
  replacement: string,
): { text: string; cursor: number } => {
  // A space after, so that typing goes on; not doubled if one is there.
  const after = text.slice(selectionEnd);
  const inserted = after.startsWith(" ") ? replacement : `${replacement} `;
  return {
    text: text.slice(0, intent.start) + inserted + after,
    cursor: intent.start + replacement.length + 1,
  };
};
