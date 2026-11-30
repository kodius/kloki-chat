import type { Reaction, ZulipEvent } from "../../../lib/zulip/types.ts";

/** One emoji on a message, with everyone who reacted with it. */
export type ReactionGroup = {
  emojiName: string;
  emojiCode: string;
  reactionType: Reaction["reaction_type"];
  /** In the order they reacted. */
  userIds: number[];
  selfReacted: boolean;
};

/** What makes two reactions the same emoji. */
const sameEmoji = (
  a: Pick<Reaction, "emoji_code" | "reaction_type">,
  b: Pick<Reaction, "emoji_code" | "reaction_type">,
): boolean =>
  a.emoji_code === b.emoji_code && a.reaction_type === b.reaction_type;

/** A message's reactions by emoji, in the order each emoji first appeared. */
export const groupReactions = (
  reactions: readonly Reaction[] | undefined,
  selfUserId: number,
): ReactionGroup[] => {
  const groups: ReactionGroup[] = [];
  for (const reaction of reactions ?? []) {
    let group = groups.find(
      (other) =>
        other.emojiCode === reaction.emoji_code &&
        other.reactionType === reaction.reaction_type,
    );
    if (!group) {
      group = {
        emojiName: reaction.emoji_name,
        emojiCode: reaction.emoji_code,
        reactionType: reaction.reaction_type,
        userIds: [],
        selfReacted: false,
      };
      groups.push(group);
    }
    group.userIds.push(reaction.user_id);
    if (reaction.user_id === selfUserId) group.selfReacted = true;
  }
  return groups;
};

/**
 * https://zulip.com/api/get-events#reaction-add (and -remove)
 *
 * The message's reactions after the event; the same array when it changes
 * nothing (a reaction added twice, or removed when it isn't there).
 */
export const applyReactionEvent = (
  reactions: readonly Reaction[] | undefined,
  event: ZulipEvent,
): readonly Reaction[] => {
  const current = reactions ?? [];
  const reaction: Reaction = {
    emoji_name: event.emoji_name as string,
    emoji_code: event.emoji_code as string,
    reaction_type: event.reaction_type as Reaction["reaction_type"],
    user_id: event.user_id as number,
  };
  const index = current.findIndex(
    (other) => other.user_id === reaction.user_id && sameEmoji(other, reaction),
  );
  if (event.op === "add") {
    return index === -1 ? [...current, reaction] : current;
  }
  if (event.op === "remove" && index !== -1) {
    return current.filter((_, at) => at !== index);
  }
  return current;
};
