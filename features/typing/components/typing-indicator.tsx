import { View } from "react-native";

import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import type { SendableNarrow } from "@/features/messages/helpers/narrow";
import { interpolate } from "@/lib/i18n/interpolate";
import { useMessages } from "@/lib/i18n/use-messages";
import { useWatch } from "@/lib/store/use-watch";

/** "Ana is typing…", above the compose box, while someone is. */
export const TypingIndicator = (props: { narrow: SendableNarrow }) => {
  const m = useMessages();
  const store = usePerAccountStore();
  const typing = useWatch(store.typing);
  const names = typing
    .typistsIn(props.narrow.key)
    .map((userId) => store.users.get(userId)?.fullName)
    .filter((name): name is string => name !== undefined);

  if (names.length === 0) return null;
  const text =
    names.length === 1
      ? interpolate(m.typing.one, { name: names[0] })
      : names.length === 2
        ? interpolate(m.typing.two, { first: names[0], second: names[1] })
        : m.typing.several;
  return (
    <View className="px-screen pb-1">
      <_Text variant="caption" numberOfLines={1}>
        {text}
      </_Text>
    </View>
  );
};
