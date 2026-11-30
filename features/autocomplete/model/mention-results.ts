import { matchName, normalizeForMatch, QUALITY_RANK } from "./match.ts";

export type MentionCandidateUser = {
  userId: number;
  fullName: string;
  email: string | null;
  isBot: boolean;
  isActive: boolean;
};

export type MentionCandidateGroup = {
  id: number;
  name: string;
  isSystemGroup: boolean;
  deactivated: boolean;
};

export type WildcardOption =
  "all" | "everyone" | "channel" | "stream" | "topic";

export type MentionResult =
  | { kind: "wildcard"; option: WildcardOption }
  | { kind: "user"; userId: number; fullName: string }
  | { kind: "group"; id: number; name: string };

export type MentionContext = {
  selfUserId: number;
  /** Whether the message being written goes to a channel. */
  toChannel: boolean;
  /**
   * The id of the user's latest message in the conversation being written
   * to, and in its channel: who is around is likelier to be meant.
   */
  latestMessageIdInConversation: (userId: number) => number | null;
  latestMessageIdInChannel: (userId: number) => number | null;
  /** The id of the latest message of a DM conversation with the user. */
  latestDmMessageId: (userId: number) => number | null;
};

/** The later message first; someone with one before someone with none. */
const byRecency = (a: number | null, b: number | null): number =>
  a === b ? 0 : a === null ? 1 : b === null ? -1 : b - a;

/**
 * Who a mention being typed could be, best first: wildcards, then users by
 * how well the name matches, then groups, then users matched only by
 * e-mail. Among users equally well matched: recent in the conversation,
 * recent in the channel, recent in DMs, people before bots, then by name.
 */
export const mentionResults = (
  query: { raw: string; silent: boolean },
  users: Iterable<MentionCandidateUser>,
  groups: Iterable<MentionCandidateGroup>,
  context: MentionContext,
): MentionResult[] => {
  const normalized = normalizeForMatch(query.raw);
  const results: MentionResult[] = [];

  // A silent mention of everyone would be no mention at all.
  if (!query.silent) {
    const matches = (option: WildcardOption) => option.includes(normalized);
    const everyone: WildcardOption[] = context.toChannel
      ? ["all", "everyone", "channel", "stream"]
      : ["all", "everyone"];
    // These all mean the same, so one is enough: the first that matches.
    const first = everyone.find(matches);
    if (first) results.push({ kind: "wildcard", option: first });
    if (context.toChannel && matches("topic")) {
      results.push({ kind: "wildcard", option: "topic" });
    }
  }

  type Ranked = { rank: number; user: MentionCandidateUser; name: string };
  const ranked: Ranked[] = [];
  for (const user of users) {
    if (!user.isActive) continue;
    const name = normalizeForMatch(user.fullName);
    const quality = matchName(normalized, name);
    if (quality) {
      ranked.push({ rank: QUALITY_RANK[quality], user, name });
    } else if (
      user.email !== null &&
      normalizeForMatch(user.email).startsWith(normalized)
    ) {
      ranked.push({ rank: 6, user, name });
    }
  }

  const rankedGroups: {
    rank: number;
    group: MentionCandidateGroup;
    name: string;
  }[] = [];
  for (const group of groups) {
    if (group.isSystemGroup || group.deactivated) continue;
    const name = normalizeForMatch(group.name);
    const quality = matchName(normalized, name);
    if (quality)
      rankedGroups.push({ rank: 3 + QUALITY_RANK[quality], group, name });
  }

  ranked.sort(
    (a, b) =>
      a.rank - b.rank ||
      (context.toChannel
        ? byRecency(
            context.latestMessageIdInConversation(a.user.userId),
            context.latestMessageIdInConversation(b.user.userId),
          ) ||
          byRecency(
            context.latestMessageIdInChannel(a.user.userId),
            context.latestMessageIdInChannel(b.user.userId),
          )
        : 0) ||
      byRecency(
        context.latestDmMessageId(a.user.userId),
        context.latestDmMessageId(b.user.userId),
      ) ||
      Number(a.user.isBot) - Number(b.user.isBot) ||
      (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
  );
  rankedGroups.sort(
    (a, b) =>
      a.rank - b.rank || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
  );

  // Users matched by name, then groups, then users matched by e-mail only.
  for (const { rank, user } of ranked) {
    if (rank < 6) {
      results.push({
        kind: "user",
        userId: user.userId,
        fullName: user.fullName,
      });
    }
  }
  for (const { group } of rankedGroups) {
    results.push({ kind: "group", id: group.id, name: group.name });
  }
  for (const { rank, user } of ranked) {
    if (rank === 6) {
      results.push({
        kind: "user",
        userId: user.userId,
        fullName: user.fullName,
      });
    }
  }
  return results;
};

/**
 * The Markdown of a mention. A user is named, with the id added when
 * someone else has the same name.
 */
export const mentionMarkdown = (
  result: MentionResult,
  options: {
    silent: boolean;
    /** Whether another user has this full name too. */
    isNameAmbiguous: (fullName: string) => boolean;
  },
): string => {
  const at = options.silent ? "@_" : "@";
  switch (result.kind) {
    case "wildcard":
      // `stream` is the old word for `channel`.
      return `@**${result.option === "stream" ? "channel" : result.option}**`;
    case "group":
      return `${at}*${result.name}*`;
    case "user":
      return options.isNameAmbiguous(result.fullName)
        ? `${at}**${result.fullName}|${result.userId}**`
        : `${at}**${result.fullName}**`;
  }
};
