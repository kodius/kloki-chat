/**
 * What stands in a message for a file while it uploads, and what takes its
 * place when it has: a link to the file, or nothing if it failed.
 *
 * The placeholder is found again by its exact text, so two uploads of files
 * with one name get different ones.
 */
export const uploadPlaceholder = (
  uploadingLabel: string,
  existingText: string,
): string => {
  let placeholder = `[${uploadingLabel}]()`;
  for (let n = 2; existingText.includes(placeholder); n++) {
    placeholder = `[${uploadingLabel} (${n})]()`;
  }
  return placeholder;
};

/** A file's name as the text of a Markdown link: brackets would end it early. */
export const fileLink = (name: string, path: string): string =>
  `[${name.replace(/[[\]]/g, "")}](${path})`;

/** The text with `insertion` at the cursor, on a line of its own if in mid-line. */
export const insertAtCursor = (
  text: string,
  cursor: number,
  insertion: string,
): { text: string; cursor: number } => {
  const before = text.slice(0, cursor);
  const after = text.slice(cursor);
  const lead = before === "" || before.endsWith("\n") ? "" : "\n";
  const piece = `${lead}${insertion}\n`;
  return { text: before + piece + after, cursor: before.length + piece.length };
};
