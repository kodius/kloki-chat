import { Stack } from "expo-router";

import { fadeScreenLayout } from "@/components/ui/screen-fade";
import { tabStackOptions } from "@/features/navigation/helpers/tab-stack-options";
import { useThemeColor } from "@/hooks/use-theme-color";

export default function TabStackLayout() {
  const background = useThemeColor("--background");
  const foreground = useThemeColor("--foreground");
  return (
    <Stack
      screenLayout={fadeScreenLayout}
      screenOptions={tabStackOptions({ background, foreground })}
    />
  );
}
