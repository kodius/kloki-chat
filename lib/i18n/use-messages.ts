import { useI18n } from "@/lib/i18n/i18n-context";
import { messageRecord } from "@/lib/i18n/record";
import type { Messages } from "@/lib/i18n/types";

export const useMessages = (): Messages => {
  const { locale } = useI18n();
  return messageRecord[locale];
};
