import { en } from "@/lib/i18n/messages/en";
import { hr } from "@/lib/i18n/messages/hr";
import type { Lang, Messages } from "@/lib/i18n/types";

export const messageRecord: Record<Lang, Messages> = {
  en,
  hr,
};

export const isSupportedLang = (value: unknown): value is Lang => {
  return value === "en" || value === "hr";
};
