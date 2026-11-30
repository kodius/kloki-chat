import { View } from "react-native";

import { _Text } from "@/components/ui/text";

/** How many unread messages, as a pill; nothing for zero. */
export const UnreadBadge = (props: { count: number }) => {
  if (props.count <= 0) return null;
  return (
    <View className="h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5">
      <_Text
        variant="caption"
        className="font-semibold text-primary-foreground"
      >
        {props.count > 999 ? "999+" : props.count}
      </_Text>
    </View>
  );
};

/** Unread messages only in muted topics: a dot, not a number. */
export const MutedUnreadDot = () => (
  <View className="size-2 rounded-full bg-neutral-400" />
);
