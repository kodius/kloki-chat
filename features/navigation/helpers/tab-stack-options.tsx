import type { NativeStackNavigationOptions } from "expo-router";
import { Platform } from "react-native";

import { MenuButton } from "@/features/menu/components/menu-button";
import { FONT_FAMILY } from "@/lib/fonts";

/**
 * The header of a tab's own stack: on iOS the native large title, which
 * collapses into the bar as the list scrolls under it; on Android a plain bar.
 * The weights are Kloki GO's, and so is the picture in the corner.
 * Colors are added by the layout, which knows the theme.
 */
export const tabStackOptions = (colors: {
  background: string;
  foreground: string;
}): NativeStackNavigationOptions => ({
  headerLargeTitle: true,
  headerShadowVisible: false,
  headerLargeTitleShadowVisible: false,
  headerTransparent: Platform.OS === "ios",
  headerLargeStyle: { backgroundColor: "transparent" },
  headerStyle:
    Platform.OS === "ios" ? undefined : { backgroundColor: colors.background },
  headerTitleStyle: {
    fontFamily: FONT_FAMILY,
    fontWeight: "700",
    color: colors.foreground,
  },
  headerLargeTitleStyle: {
    fontFamily: FONT_FAMILY,
    fontWeight: "800",
    color: colors.foreground,
  },
  headerLeft: () => <MenuButton />,
  headerTintColor: colors.foreground,
  contentStyle: { backgroundColor: colors.background },
});
