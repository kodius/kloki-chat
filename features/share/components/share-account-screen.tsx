import { Redirect, Stack, useRouter } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";

import { FULL_SCREEN_SCROLL } from "@/components/ui/full-screen-scroll";
import { _Text } from "@/components/ui/text";
import { useGlobalStore } from "@/features/accounts/hooks/use-global-store";
import { pendingShare } from "@/features/share/store/pending-share";
import { useMessages } from "@/lib/i18n/use-messages";
import { useWatch } from "@/lib/store/use-watch";

/**
 * The first step of sharing into the chat: which account. With one account
 * there is nothing to pick, and this goes straight on.
 */
export const ShareAccountScreen = () => {
  const m = useMessages();
  const router = useRouter();
  const store = useGlobalStore();
  const share = useWatch(pendingShare);

  if (!share.content) return <Redirect href="/" />;
  if (store.accounts.length === 0) return <Redirect href="/sign-in" />;
  if (store.accounts.length === 1) {
    return <Redirect href={`/account/${store.accounts[0].id}/share`} />;
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      {...FULL_SCREEN_SCROLL}
    >
      <Stack.Screen options={{ title: m.share.pickAccount }} />
      <View className="mx-screen mt-4 overflow-hidden rounded-xl bg-card">
        {store.accounts.map((account) => (
          <Pressable
            key={account.id}
            accessibilityRole="button"
            onPress={() => router.replace(`/account/${account.id}/share`)}
            className="min-h-14 justify-center px-4 py-2 active:opacity-60"
          >
            <_Text variant="subheading" numberOfLines={1}>
              {account.realmName}
            </_Text>
            <_Text variant="caption" numberOfLines={1}>
              {account.email}
            </_Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
};
