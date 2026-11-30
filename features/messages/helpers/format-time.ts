import type { Lang } from "@/lib/i18n/types";

const LOCALE: Record<Lang, string> = { en: "en-GB", hr: "hr-HR" };

export const formatTime = (ms: number, lang: Lang): string =>
  new Date(ms).toLocaleTimeString(LOCALE[lang], {
    hour: "2-digit",
    minute: "2-digit",
  });

const startOfDay = (ms: number): number => {
  const date = new Date(ms);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
};

/** "Today", "Yesterday", or the date, with the year only when it isn't this one. */
export const formatDay = (
  ms: number,
  lang: Lang,
  labels: { today: string; yesterday: string },
  now: number = Date.now(),
): string => {
  const days = Math.round((startOfDay(now) - startOfDay(ms)) / 86_400_000);
  if (days === 0) return labels.today;
  if (days === 1) return labels.yesterday;
  const sameYear = new Date(ms).getFullYear() === new Date(now).getFullYear();
  return new Date(ms).toLocaleDateString(LOCALE[lang], {
    day: "numeric",
    month: "long",
    ...(sameYear ? {} : { year: "numeric" }),
  });
};

/** A moment in the device's time zone: "Fri, 8 Mar 2024, 00:00". */
export const formatDateTime = (iso: string, lang: Lang): string =>
  new Date(iso).toLocaleString(LOCALE[lang], {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
