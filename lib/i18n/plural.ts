export type PluralCategory = "one" | "few" | "many";

// Croatian plural category for a count: 1 → "one" (prijava), 2–4 → "few"
// (prijave), everything else → "many" (prijava). English collapses few and many
// onto the same plural, so the same selector drives both locales for the small
// counts we deal with. Mirrors kloking-core's pluralCategory verbatim so a
// number never reads differently on web and mobile.
export const pluralCategory = (n: number): PluralCategory => {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return "one";
  if ([2, 3, 4].includes(mod10) && ![12, 13, 14].includes(mod100)) return "few";
  return "many";
};

/** "1 aktivan" / "3 aktivna" / "7 aktivnih" — the count and the form that goes
 *  with it. Croatian picks a different word at 1, at 2-4 and above; English
 *  supplies the same string for the last two and reads correctly anyway. */
export const pluralize = (
  count: number,
  forms: Record<PluralCategory, string>,
): string => `${count} ${forms[pluralCategory(count)]}`;
