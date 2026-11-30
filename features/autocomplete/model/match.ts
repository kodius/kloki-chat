/** Lowercase, without accents: how names and queries are compared. */
export const normalizeForMatch = (value: string): string =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    // Not decomposed by NFKD, and common in the names here.
    .replace(/đ/g, "d");

/**
 * How well a query matches a name, best first: the whole name; its start;
 * or each word of the query starting a word of the name, in order.
 */
export type MatchQuality = "exact" | "prefix" | "wordPrefixes";

export const matchName = (
  normalizedQuery: string,
  normalizedName: string,
): MatchQuality | null => {
  if (normalizedName.startsWith(normalizedQuery)) {
    return normalizedName.length === normalizedQuery.length
      ? "exact"
      : "prefix";
  }
  const queryWords = normalizedQuery.split(" ");
  const nameWords = normalizedName.split(" ");
  let matched = 0;
  for (const word of nameWords) {
    if (matched === queryWords.length) break;
    if (word.startsWith(queryWords[matched])) matched++;
  }
  return matched === queryWords.length ? "wordPrefixes" : null;
};

export const QUALITY_RANK: Record<MatchQuality, number> = {
  exact: 0,
  prefix: 1,
  wordPrefixes: 2,
};
