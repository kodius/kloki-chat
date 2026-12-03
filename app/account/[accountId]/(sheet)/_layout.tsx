import { Stack } from "expo-router";

import { fadeScreenLayout } from "@/components/ui/screen-fade";
import { useThemeColor } from "@/hooks/use-theme-color";
import { FONT_FAMILY } from "@/lib/fonts";

/**
 * The menu is a sheet over the tabs with a stack of its own: whatever it
 * leads to pushes inside the sheet, with the native back button, and closing
 * the sheet leaves it all at once. Its pages of settings live here only; the
 * conversations it leads to are the shared routes of `(main,sheet)/`, which
 * the router expands into both stacks, and a link opens the copy in the stack
 * it was pressed in.
 */
export default function MenuLayout() {
  const background = useThemeColor("--background");
  const foreground = useThemeColor("--foreground");

  return (
    <Stack
      screenLayout={fadeScreenLayout}
      screenOptions={{
        headerBackButtonDisplayMode: "minimal",
        headerShadowVisible: false,
        headerLargeTitleShadowVisible: false,
        headerStyle: { backgroundColor: background },
        headerLargeStyle: { backgroundColor: "transparent" },
        headerTitleStyle: { fontFamily: FONT_FAMILY, fontWeight: "700" },
        headerLargeTitleStyle: { fontFamily: FONT_FAMILY, fontWeight: "800" },
        headerTintColor: foreground,
        contentStyle: { backgroundColor: background },
      }}
    >
      {/* Kloki GO's profile: a small title, the indigo card carries the name. */}
      <Stack.Screen name="menu/index" />
      {/* Pages of settings read like Kloki GO's: the large title, which
          collapses into the bar. Conversations keep the small one. */}
      {["menu/settings", "menu/organizations", "menu/licenses"].map((name) => (
        <Stack.Screen
          key={name}
          name={name}
          options={{ headerLargeTitle: true }}
        />
      ))}
    </Stack>
  );
}
