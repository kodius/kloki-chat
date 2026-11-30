import { channelLinkFragment } from "../../content/helpers/internal-link.ts";
import { matchName, normalizeForMatch, QUALITY_RANK } from "./match.ts";

export type ChannelCandidate = {
  stream_id: number;
  name: string;
  is_archived?: boolean;
};

/**
 * The channels a link being typed could name, best first: by how well the
 * name matches, then the channel being written to, then the ones the user
 * is in, then by name.
 */
export const channelResults = <T extends ChannelCandidate>(
  rawQuery: string,
  channels: Iterable<T>,
  context: {
    composingToChannelId: number | null;
    isSubscribed: (channelId: number) => boolean;
  },
): T[] => {
  const query = normalizeForMatch(rawQuery);
  const ranked: { rank: number; channel: T; name: string }[] = [];
  for (const channel of channels) {
    if (channel.is_archived) continue;
    const name = normalizeForMatch(channel.name);
    const quality = matchName(query, name);
    if (quality) ranked.push({ rank: QUALITY_RANK[quality], channel, name });
  }
  const first = (yes: boolean) => (yes ? 0 : 1);
  return ranked
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        first(a.channel.stream_id === context.composingToChannelId) -
          first(b.channel.stream_id === context.composingToChannelId) ||
        first(context.isSubscribed(a.channel.stream_id)) -
          first(context.isSubscribed(b.channel.stream_id)) ||
        (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
    )
    .map(({ channel }) => channel);
};

const AVOIDED: Record<string, string> = {
  "`": "&#96;",
  ">": "&gt;",
  "*": "&#42;",
  "&": "&amp;",
  "[": "&#91;",
  "]": "&#93;",
  $$: "&#36;&#36;",
};
const AVOIDED_PATTERN = /[`>*&[\]]|\$\$/g;

/**
 * The Markdown of a link to a channel: `#**name**`, or, for a name the
 * `#**…**` syntax can't hold, an ordinary link to the channel's URL.
 */
export const channelLinkMarkdown = (channel: ChannelCandidate): string => {
  if (!channel.name.match(AVOIDED_PATTERN)) return `#**${channel.name}**`;
  const text = channel.name.replace(AVOIDED_PATTERN, (found) => AVOIDED[found]);
  return `[#${text}](#${channelLinkFragment(channel)})`;
};

/**
 * The channel's topics that a topic being typed could be: those holding
 * the text, latest first as given, the one typed in full left out.
 */
export const topicResults = (
  rawQuery: string,
  topics: Iterable<{ name: string }>,
  emptyTopicDisplayName: string,
): string[] => {
  const query = normalizeForMatch(rawQuery);
  const results: string[] = [];
  for (const { name } of topics) {
    if (name === rawQuery) continue;
    const shown = name === "" ? emptyTopicDisplayName : name;
    if (normalizeForMatch(shown).includes(query)) results.push(name);
  }
  return results;
};
