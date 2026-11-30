import { Stack, useLocalSearchParams } from "expo-router";

import { PerAccountStoreProvider } from "@/features/account-store/components/per-account-store-provider";
import { useThemeColor } from "@/hooks/use-theme-color";
import { FONT_FAMILY } from "@/lib/fonts";

export const unstable_settings = { initialRouteName: "(tabs)" };

export default function AccountLayout() {
  const { accountId } = useLocalSearchParams<{ accountId: string }>();
  const background = useThemeColor("--background");
  const foreground = useThemeColor("--foreground");

  return (
    <PerAccountStoreProvider accountId={Number(accountId)}>
      <Stack
        screenOptions={{
          // The platform's own header: its back button, its swipe back.
          headerBackButtonDisplayMode: "minimal",
          headerShadowVisible: false,
          headerStyle: { backgroundColor: background },
          headerTitleStyle: { fontFamily: FONT_FAMILY },
          headerTintColor: foreground,
          contentStyle: { backgroundColor: background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="message-actions"
          options={{
            headerShown: false,
            // The platform's own sheet: half the screen, or pulled up to all.
            presentation: "formSheet",
            sheetAllowedDetents: [0.6, 1],
            sheetGrabberVisible: true,
            sheetCornerRadius: 20,
          }}
        />
        <Stack.Screen name="emoji-picker" options={{ presentation: "modal" }} />
        <Stack.Screen
          name="read-receipts"
          options={{ presentation: "modal" }}
        />
        <Stack.Screen name="rename-topic" options={{ presentation: "modal" }} />
        <Stack.Screen name="set-status" options={{ presentation: "modal" }} />
        <Stack.Screen name="new-dm" options={{ presentation: "modal" }} />
        <Stack.Screen
          name="lightbox"
          options={{
            headerShown: false,
            presentation: "transparentModal",
            animation: "fade",
            contentStyle: { backgroundColor: "transparent" },
          }}
        />
      </Stack>
    </PerAccountStoreProvider>
  );
}
