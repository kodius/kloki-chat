import type { NativeStackNavigationOptions } from "expo-router";
import { Platform } from "react-native";

import { FONT_FAMILY } from "@/lib/fonts";

/**
 * The header of a tab's own stack: on iOS the native large title, which
 * collapses into the bar as the list scrolls under it; on Android a plain bar.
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
  headerTitleStyle: { fontFamily: FONT_FAMILY, color: colors.foreground },
  headerLargeTitleStyle: { fontFamily: FONT_FAMILY, color: colors.foreground },
  headerTintColor: colors.foreground,
  contentStyle: { backgroundColor: colors.background },
});
