import {
  createContext,
  useContext,
  useState,
  type PropsWithChildren,
} from "react";

import type { Lang } from "@/lib/i18n/types";

type I18nContextValue = {
  locale: Lang;
  setLocale: (locale: Lang) => void;
};

const I18nContext = createContext<I18nContextValue>({
  locale: "en",
  setLocale: () => {},
});

type Props = PropsWithChildren<{
  initialLocale: Lang;
}>;

export const I18nProvider = (props: Props) => {
  const [locale, setLocale] = useState<Lang>(props.initialLocale);

  return (
    <I18nContext.Provider value={{ locale, setLocale }}>
      {props.children}
    </I18nContext.Provider>
  );
};

export const useI18n = (): I18nContextValue => {
  return useContext(I18nContext);
};
