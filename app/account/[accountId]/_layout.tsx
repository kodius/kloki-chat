import { Stack, useLocalSearchParams } from "expo-router";

import { PerAccountStoreProvider } from "@/features/account-store/components/per-account-store-provider";
import { useThemeColor } from "@/hooks/use-theme-color";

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
          headerTintColor: foreground,
          contentStyle: { backgroundColor: background },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
      </Stack>
    </PerAccountStoreProvider>
  );
}
