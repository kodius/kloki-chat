import type { Submessage } from "../../../lib/zulip/types.ts";

export type PollOption = {
  /**
   * How votes name the option: `canned,<index>` for one the poll started
   * with, `<user id>,<index>` for one a user added.
   */
  key: string;
  text: string;
  /** In the order they voted. */
  voterIds: number[];
};

export type Poll = { question: string; options: PollOption[] };

/** A poll can't be made to hold options without end. */
const MAX_OPTION_INDEX = 1000;

const parse = (content: string): Record<string, unknown> | null => {
  try {
    const json: unknown = JSON.parse(content);
    return typeof json === "object" && json !== null
      ? (json as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
};

/**
 * The poll a message's submessages add up to; null when the message isn't
 * a poll.
 *
 * The first submessage, from the message's sender, says what the widget is
 * and how it starts. Every later one is something someone did to it: added
 * an option, voted or took a vote back, or (the sender only) changed the
 * question. Anything malformed or not allowed is skipped.
 */
export const pollFromSubmessages = (
  submessages: readonly Submessage[] | undefined,
  messageSenderId: number,
): Poll | null => {
  const [first, ...events] = submessages ?? [];
  if (!first || first.msg_type !== "widget") return null;
  const widget = parse(first.content);
  if (widget?.widget_type !== "poll") return null;
  const extra = (widget.extra_data ?? {}) as {
    question?: unknown;
    options?: unknown;
  };

  const options = new Map<string, PollOption>();
  const texts = new Set<string>();
  const addOption = (
    senderId: number | null,
    index: unknown,
    text: unknown,
  ) => {
    if (typeof index !== "number" || typeof text !== "string") return;
    if (!Number.isInteger(index) || index < 0 || index > MAX_OPTION_INDEX)
      return;
    // The same option twice would split its votes.
    if (texts.has(text)) return;
    const key = `${senderId ?? "canned"},${index}`;
    if (options.has(key)) return;
    options.set(key, { key, text, voterIds: [] });
    texts.add(text);
  };

  let question = typeof extra.question === "string" ? extra.question : "";
  if (Array.isArray(extra.options)) {
    extra.options.forEach((text, index) => addOption(null, index, text));
  }

  for (const submessage of events) {
    if (submessage.msg_type !== "widget") continue;
    const event = parse(submessage.content);
    if (!event) continue;
    switch (event.type) {
      case "new_option":
        addOption(submessage.sender_id, event.idx, event.option);
        break;
      case "question":
        if (
          submessage.sender_id === messageSenderId &&
          typeof event.question === "string"
        ) {
          question = event.question;
        }
        break;
      case "vote": {
        const option =
          typeof event.key === "string" ? options.get(event.key) : undefined;
        if (!option) break;
        const at = option.voterIds.indexOf(submessage.sender_id);
        if (event.vote === 1 && at === -1) {
          option.voterIds.push(submessage.sender_id);
        } else if (event.vote === -1 && at !== -1) {
          option.voterIds.splice(at, 1);
        }
        break;
      }
    }
  }
  return { question, options: [...options.values()] };
};

/** The submessage that casts the user's vote for an option, or takes it back. */
export const voteSubmessage = (key: string, vote: boolean): string =>
  JSON.stringify({ type: "vote", key, vote: vote ? 1 : -1 });

/**
 * The submessage that adds an option. Its index must be one this user
 * hasn't used in this poll: one more than the highest they have.
 */
export const newOptionSubmessage = (
  poll: Poll,
  selfUserId: number,
  text: string,
): string => {
  let highest = -1;
  for (const option of poll.options) {
    const [owner, index] = option.key.split(",");
    if (owner === String(selfUserId))
      highest = Math.max(highest, Number(index));
  }
  // Indexes of added options start where the canned ones end, as the web
  // app's do; any unused one would serve.
  const canned = poll.options.filter((option) =>
    option.key.startsWith("canned,"),
  ).length;
  return JSON.stringify({
    type: "new_option",
    idx: Math.max(highest + 1, canned),
    option: text,
  });
};
