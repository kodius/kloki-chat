import { useI18n } from "@/lib/i18n/i18n-context";
import { setStoredLocale } from "@/lib/i18n/locale-storage";
import type { Lang } from "@/lib/i18n/types";

type UseLocaleResult = {
  locale: Lang;
  applyLocale: (next: Lang) => Promise<void>;
};

export const useLocale = (): UseLocaleResult => {
  const { locale, setLocale } = useI18n();

  const applyLocale = async (next: Lang): Promise<void> => {
    setLocale(next);
    await setStoredLocale(next);
  };

  return { locale, applyLocale };
};
