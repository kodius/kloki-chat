import { getLocales } from "expo-localization";

import { getStoredLocale } from "@/lib/i18n/locale-storage";
import type { Lang } from "@/lib/i18n/types";

// A language picked in settings wins; otherwise the device decides. Croatian
// for a Croatian device, English for every other language: the app speaks only
// these two.
export const resolveInitialLocale = async (): Promise<Lang> => {
  const stored = await getStoredLocale();
  if (stored) return stored;
  return getLocales()[0]?.languageCode === "hr" ? "hr" : "en";
};
