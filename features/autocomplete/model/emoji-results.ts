/** An emoji that can be named in a message or used as a reaction. */
export type EmojiCandidate =
  | {
      kind: "unicode";
      /** `1f44d`, or several code points joined by dashes. */
      code: string;
      /** The emoji itself. */
      emoji: string;
      name: string;
      aliases: string[];
    }
  /** One of the realm's own, or Zulip's `:zulip:`: a picture. */
  | {
      kind: "image";
      /** The realm emoji's id, or `zulip`. */
      code: string;
      url: string;
      name: string;
      aliases: string[];
      reactionType: "realm_emoji" | "zulip_extra_emoji";
    };

/**
 * How well a query matches an emoji, best first: a whole name; the start of
 * a name; the start of a word inside a name; anywhere else in a name.
 */
const QUALITIES = ["exact", "prefix", "wordAligned", "other"] as const;
type Quality = (typeof QUALITIES)[number];

const matchOne = (query: string, name: string): Quality | null => {
  if (name === query) return "exact";
  if (name.startsWith(query)) return "prefix";
  if (name.includes(`_${query}`)) return "wordAligned";
  // A short query found just anywhere finds nearly everything.
  if (query.length >= 3 && name.includes(query)) return "other";
  return null;
};

const best = (a: Quality | null, b: Quality | null): Quality | null =>
  a === null
    ? b
    : b === null
      ? a
      : QUALITIES.indexOf(a) <= QUALITIES.indexOf(b)
        ? a
        : b;

/** As emoji names are written: lowercase, words joined by underscores. */
export const normalizeEmojiQuery = (raw: string): string =>
  raw.trim().toLowerCase().replace(/\s+/g, "_");

/**
 * The emoji a name being typed could be, best match first, and within equal
 * matches in the order given (popular ones, the realm's own, the rest).
 * With nothing typed yet: the first `limit` of them.
 */
export const emojiResults = (
  rawQuery: string,
  candidates: readonly EmojiCandidate[],
  limit = 40,
): EmojiCandidate[] => {
  const query = normalizeEmojiQuery(rawQuery);
  if (query === "") return candidates.slice(0, limit);
  const byQuality = new Map<Quality, EmojiCandidate[]>(
    QUALITIES.map((quality) => [quality, []]),
  );
  for (const candidate of candidates) {
    let quality =
      candidate.kind === "unicode" && candidate.emoji === rawQuery.trim()
        ? "exact"
        : matchOne(query, candidate.name);
    for (const alias of candidate.aliases) {
      quality = best(quality, matchOne(query, alias));
    }
    if (quality) byQuality.get(quality)?.push(candidate);
  }
  return QUALITIES.flatMap((quality) => byQuality.get(quality) ?? []).slice(
    0,
    limit,
  );
};

/** The codes of the emoji offered first, in order: 👍 🎉 🙂 ❤️ 🛠️ 🐙. */
export const POPULAR_EMOJI_CODES = [
  "1f44d",
  "1f389",
  "1f642",
  "2764",
  "1f6e0",
  "1f419",
];

export const emojiFromCode = (code: string): string | null => {
  try {
    return String.fromCodePoint(
      ...code.split("-").map((hex) => parseInt(hex, 16)),
    );
  } catch {
    return null;
  }
};

/**
 * Every emoji there is to offer, in the order to offer them: the popular
 * ones, the realm's own, `:zulip:`, then the rest of Unicode's. A realm
 * emoji takes its name from any Unicode emoji that had it.
 */
export const buildEmojiCandidates = (data: {
  /** Unicode emoji: code → its names, the main one first. Null until fetched. */
  codeToNames: Record<string, string[]> | null;
  realmEmoji: { id: string; name: string; url: string }[];
  zulipExtraUrl: string;
}): EmojiCandidate[] => {
  const taken = new Set(data.realmEmoji.map((emoji) => emoji.name));
  taken.add("zulip");

  const unicode = (code: string): EmojiCandidate | null => {
    const names = (data.codeToNames?.[code] ?? []).filter(
      (name) => !taken.has(name),
    );
    const emoji = emojiFromCode(code);
    if (names.length === 0 || emoji === null) return null;
    return {
      kind: "unicode",
      code,
      emoji,
      name: names[0],
      aliases: names.slice(1),
    };
  };

  const candidates: EmojiCandidate[] = [];
  const popular = new Set(POPULAR_EMOJI_CODES);
  for (const code of POPULAR_EMOJI_CODES) {
    const candidate = unicode(code);
    if (candidate) candidates.push(candidate);
  }
  for (const emoji of data.realmEmoji) {
    candidates.push({
      kind: "image",
      code: emoji.id,
      url: emoji.url,
      name: emoji.name,
      aliases: [],
      reactionType: "realm_emoji",
    });
  }
  candidates.push({
    kind: "image",
    code: "zulip",
    url: data.zulipExtraUrl,
    name: "zulip",
    aliases: [],
    reactionType: "zulip_extra_emoji",
  });
  for (const code of Object.keys(data.codeToNames ?? {})) {
    if (popular.has(code)) continue;
    const candidate = unicode(code);
    if (candidate) candidates.push(candidate);
  }
  return candidates;
};
