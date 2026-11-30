import { Stack } from "expo-router";

import { tabStackOptions } from "@/features/navigation/helpers/tab-stack-options";
import { useThemeColor } from "@/hooks/use-theme-color";

export default function TabStackLayout() {
  const background = useThemeColor("--background");
  const foreground = useThemeColor("--foreground");
  return <Stack screenOptions={tabStackOptions({ background, foreground })} />;
}
