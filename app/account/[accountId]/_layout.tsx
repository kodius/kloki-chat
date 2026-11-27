import { Stack, useLocalSearchParams } from "expo-router";

import { PerAccountStoreProvider } from "@/features/account-store/components/per-account-store-provider";

export default function AccountLayout() {
  const { accountId } = useLocalSearchParams<{ accountId: string }>();

  return (
    <PerAccountStoreProvider accountId={Number(accountId)}>
      <Stack screenOptions={{ headerShown: false }} />
    </PerAccountStoreProvider>
  );
}
