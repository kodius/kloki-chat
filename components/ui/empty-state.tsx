import type { LucideIcon } from "lucide-react-native";
import type { ReactNode } from "react";
import { useWindowDimensions, View } from "react-native";

import { _Text } from "@/components/ui/text";
import { useThemeColor } from "@/hooks/use-theme-color";

type Props = {
  icon: LucideIcon;
  title: string;
  message?: string;
  /** A button under the text. */
  children?: ReactNode;
};

/**
 * What a list shows when it has nothing, in the middle of the screen.
 *
 * For a list's `ListEmptyComponent`. A list under a large title can't
 * centre its content by growing (it would be centred in the whole screen,
 * header included), so the height is a share of the window's instead: what
 * is left between the header and the tab bar.
 */
export const EmptyState = (props: Props) => {
  const { height } = useWindowDimensions();
  const muted = useThemeColor("--muted-foreground");
  const Icon = props.icon;
  return (
    <View
      className="items-center justify-center gap-2 px-screen"
      style={{ minHeight: height * 0.62 }}
    >
      <Icon size={40} color={muted} />
      <_Text variant="heading" className="text-center">
        {props.title}
      </_Text>
      {props.message ? (
        <_Text variant="muted" className="text-center">
          {props.message}
        </_Text>
      ) : null}
      {props.children ? <View className="pt-3">{props.children}</View> : null}
    </View>
  );
};
