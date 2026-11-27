import { View } from "react-native";

import { _Text } from "@/components/ui/text";
import { formatDay } from "@/features/messages/helpers/format-time";
import { useLocale } from "@/lib/i18n/use-locale";
import { useMessages } from "@/lib/i18n/use-messages";

export const DateRow = (props: { timestamp: number }) => {
  const m = useMessages();
  const { locale } = useLocale();

  return (
    <View className="flex-row items-center gap-3 px-screen pb-1 pt-5">
      <View className="h-px flex-1 bg-border" />
      <_Text variant="caption">
        {formatDay(props.timestamp, locale, {
          today: m.conversation.today,
          yesterday: m.conversation.yesterday,
        })}
      </_Text>
      <View className="h-px flex-1 bg-border" />
    </View>
  );
};
