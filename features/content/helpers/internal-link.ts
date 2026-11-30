import {
  channelNarrow,
  dmNarrow,
  MENTIONS_NARROW,
  STARRED_NARROW,
  topicNarrow,
  type Narrow,
} from "../../messages/helpers/narrow.ts";

export type NarrowLink = {
  narrow: Narrow;
  /** The message the link points at within the narrow, if it names one. */
  nearMessageId: number | null;
};

/** What parsing needs to know of the realm. */
export type LinkContext = {
  realmUrl: string;
  selfUserId: number;
  hasChannel: (channelId: number) => boolean;
  channelIdByName: (name: string) => number | null;
};

/**
 * Undoes the web app's encoding of a URL fragment's parts, which is
 * percent-encoding with `.` for `%`. Null if malformed.
 */
export const decodeHashComponent = (value: string): string | null => {
  try {
    return decodeURIComponent(value.replaceAll(".", "%"));
  } catch {
    return null;
  }
};

const HASH_REPLACEMENTS: Record<string, string> = {
  "%": ".",
  "!": ".21",
  "'": ".27",
  "(": ".28",
  ")": ".29",
  "*": ".2A",
  ".": ".2E",
};

/** The web app's encoding of a part of a URL fragment: see `decodeHashComponent`. */
export const encodeHashComponent = (value: string): string =>
  encodeURIComponent(value).replace(
    /[%!'()*.]/g,
    (char) => HASH_REPLACEMENTS[char],
  );

/** The fragment of a channel's URL in the web app: `narrow/channel/12-general`. */
export const channelLinkFragment = (channel: {
  stream_id: number;
  name: string;
}): string =>
  `narrow/channel/${channel.stream_id}-${encodeHashComponent(channel.name.replaceAll(" ", "-"))}`;

const parseChannelOperand = (
  operand: string,
  context: LinkContext,
): number | null => {
  // Now `12-name`, with only the id meant; once it was the name alone, and
  // a name may itself begin with digits.
  const match = /^(\d+)(?:-.*)?$/.exec(operand);
  const id = match ? Number(match[1]) : null;
  if (id !== null && context.hasChannel(id)) return id;
  const name = decodeHashComponent(operand);
  if (name === null) return null;
  return context.channelIdByName(name) ?? id;
};

/** `1,2-group`, `11-name` or `1,2`: the ids before any dash. */
const parseDmOperand = (operand: string): number[] | null => {
  const match = /^(\d+(?:,\d+)*)(?:-.*)?$/.exec(operand);
  return match ? match[1].split(",").map(Number) : null;
};

const parseId = (operand: string): number | null =>
  /^\d+$/.test(operand) ? Number(operand) : null;

/**
 * The narrow a URL of the realm's web app leads to (`/#narrow/…`); null for
 * any other URL, and for a narrow this app has no view of.
 */
export const parseNarrowLink = (
  url: URL,
  context: LinkContext,
): NarrowLink | null => {
  let realm: URL;
  try {
    realm = new URL(context.realmUrl);
  } catch {
    return null;
  }
  if (url.origin !== realm.origin) return null;
  if (url.pathname !== "/" && url.pathname !== "") return null;
  if (url.search !== "") return null;

  const [category, ...segments] = url.hash.replace(/^#/, "").split("/");
  if (segments.length > 1 && segments[segments.length - 1] === "")
    segments.pop();
  if (category !== "narrow") return null;
  if (segments.length === 0 || segments.length % 2 !== 0) return null;

  let channelId: number | null = null;
  let topic: string | null = null;
  let dmIds: number[] | null = null;
  let withId: number | null = null;
  let nearMessageId: number | null = null;
  const is = new Set<string>();

  for (let i = 0; i < segments.length; i += 2) {
    const operand = segments[i + 1];
    switch (segments[i]) {
      case "stream":
      case "channel":
        if (channelId !== null) return null;
        channelId = parseChannelOperand(operand, context);
        if (channelId === null) return null;
        break;
      case "topic":
      case "subject":
        if (topic !== null) return null;
        topic = decodeHashComponent(operand);
        if (topic === null) return null;
        break;
      case "dm":
      case "pm-with":
        if (dmIds !== null) return null;
        dmIds = parseDmOperand(operand);
        if (dmIds === null) return null;
        break;
      case "with":
        if (withId !== null) return null;
        withId = parseId(operand);
        if (withId === null) return null;
        break;
      case "near":
        if (nearMessageId !== null) return null;
        nearMessageId = parseId(operand);
        if (nearMessageId === null) return null;
        break;
      case "is":
        is.add(operand);
        break;
      default:
        // Unknown, or negated (`-topic`).
        return null;
    }
  }

  let narrow: Narrow;
  if (is.size > 0) {
    if (channelId !== null || topic !== null || dmIds !== null) return null;
    if (withId !== null || is.size > 1) return null;
    if (is.has("mentioned")) narrow = MENTIONS_NARROW;
    else if (is.has("starred")) narrow = STARRED_NARROW;
    else return null;
  } else if (dmIds !== null) {
    if (channelId !== null || topic !== null || withId !== null) return null;
    narrow = dmNarrow(dmIds, context.selfUserId);
  } else if (channelId !== null) {
    if (topic !== null) narrow = topicNarrow(channelId, topic);
    else if (withId !== null) return null;
    else narrow = channelNarrow(channelId);
  } else {
    return null;
  }
  // `with` names a message whose conversation is meant, wherever it has
  // moved to: the closest this app comes is to look for it there.
  return { narrow, nearMessageId: nearMessageId ?? withId };
};

/**
 * The URL of a conversation in the realm's web app, at a message: what a
 * "link to this message" is.
 */
export const messageLink = (
  realmUrl: string,
  narrow:
    | { kind: "dm"; allRecipientIds: number[] }
    | { kind: "topic"; channelId: number; topic: string },
  messageId: number,
  channelName: string | null,
): string => {
  const where =
    narrow.kind === "dm"
      ? `dm/${narrow.allRecipientIds.join(",")}-${narrow.allRecipientIds.length > 2 ? "group" : "dm"}`
      : `channel/${narrow.channelId}${channelName === null ? "" : `-${encodeHashComponent(channelName.replaceAll(" ", "-"))}`}/topic/${encodeHashComponent(narrow.topic)}`;
  return `${realmUrl}/#narrow/${where}/near/${messageId}`;
};
