import { Stack } from "expo-router";

import { fadeScreenLayout } from "@/components/ui/screen-fade";
import { tabStackOptions } from "@/features/navigation/helpers/tab-stack-options";
import { useThemeColor } from "@/hooks/use-theme-color";

/**
 * The other tabs' header (the picture, the title in their weight), but small
 * and solid from the start: a message list opens at its end, where a large
 * title would already have collapsed, and the messages would show through a
 * clear bar.
 */
export default function FeedStackLayout() {
  const background = useThemeColor("--background");
  const foreground = useThemeColor("--foreground");
  return (
    <Stack
      screenLayout={fadeScreenLayout}
      screenOptions={{
        ...tabStackOptions({ background, foreground }),
        headerLargeTitle: false,
        headerTransparent: false,
        headerStyle: { backgroundColor: background },
      }}
    />
  );
}
