import { View } from "react-native";

import { _Text } from "@/components/ui/text";
import { useMessages } from "@/lib/i18n/use-messages";

export const UnreadMarkerRow = () => {
  const m = useMessages();
  return (
    <View className="flex-row items-center gap-3 px-screen pb-1 pt-4">
      <View className="h-px flex-1 bg-primary" />
      <_Text variant="eyebrow">{m.conversation.unreadMarker}</_Text>
      <View className="h-px flex-1 bg-primary" />
    </View>
  );
};
