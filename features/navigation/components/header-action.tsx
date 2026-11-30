import { Stack } from "expo-router";
import type { LucideIcon } from "lucide-react-native";
import { Platform, Pressable } from "react-native";
import type { SFSymbol } from "sf-symbols-typescript";

import { useThemeColor } from "@/hooks/use-theme-color";

type Props = {
  label: string;
  /** iOS draws the system's symbol, in a native bar button. */
  sf: SFSymbol;
  /** Android has no symbol set to ask by name; it gets this. */
  icon: LucideIcon;
  onPress: () => void;
};

/** A button at the right of the screen's native header. */
export const HeaderAction = (props: Props) => {
  const tint = useThemeColor("--foreground");

  if (Platform.OS === "ios") {
    return (
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          icon={props.sf}
          accessibilityLabel={props.label}
          onPress={props.onPress}
        />
      </Stack.Toolbar>
    );
  }
  const Icon = props.icon;
  return (
    <Stack.Screen
      options={{
        headerRight: () => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={props.label}
            hitSlop={12}
            onPress={props.onPress}
          >
            <Icon size={22} color={tint} />
          </Pressable>
        ),
      }}
    />
  );
};
