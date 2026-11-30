import { Stack } from "expo-router";

import { useThemeColor } from "@/hooks/use-theme-color";
import { FONT_FAMILY } from "@/lib/fonts";

/** A message list opens at its end, so the title is small from the start. */
export default function FeedStackLayout() {
  const background = useThemeColor("--background");
  const foreground = useThemeColor("--foreground");
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: background },
        headerTitleStyle: { fontFamily: FONT_FAMILY },
        headerTintColor: foreground,
        contentStyle: { backgroundColor: background },
      }}
    />
  );
}
