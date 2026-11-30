/** The shortest run of backticks that doesn't occur in the content: 3 or more. */
const fenceFor = (content: string): string => {
  let longest = 0;
  for (const run of content.match(/`+/g) ?? []) {
    longest = Math.max(longest, run.length);
  }
  return "`".repeat(Math.max(3, longest + 1));
};

/**
 * What quoting a message puts in the compose box: who said it, a link to
 * where, and its text in a quote block.
 */
export const quoteAndReply = (args: {
  senderName: string;
  senderId: number;
  /** The message's own URL in the realm's web app. */
  link: string;
  /** The Markdown the message was written in. */
  rawContent: string;
}): string => {
  const fence = fenceFor(args.rawContent);
  const body = args.rawContent.endsWith("\n")
    ? args.rawContent
    : `${args.rawContent}\n`;
  return `@_**${args.senderName}|${args.senderId}** [said](${args.link}):\n${fence}quote\n${body}${fence}\n`;
};
