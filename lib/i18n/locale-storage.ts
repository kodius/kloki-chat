import * as SecureStore from "expo-secure-store";

import { isSupportedLang } from "@/lib/i18n/record";
import type { Lang } from "@/lib/i18n/types";

const LOCALE_KEY = "klokichat.locale";

export const getStoredLocale = async (): Promise<Lang | null> => {
  const value = await SecureStore.getItemAsync(LOCALE_KEY);
  return isSupportedLang(value) ? value : null;
};

export const setStoredLocale = async (locale: Lang): Promise<void> => {
  await SecureStore.setItemAsync(LOCALE_KEY, locale);
};

export const clearStoredLocale = async (): Promise<void> => {
  await SecureStore.deleteItemAsync(LOCALE_KEY);
};
