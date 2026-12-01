import { useRouter } from "expo-router";
import { Platform, Pressable } from "react-native";

import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { UserAvatar } from "@/features/users/components/user-avatar";
import { useMessages } from "@/lib/i18n/use-messages";

/**
 * The signed-in person's picture, in the corner of every tab: the way to the
 * menu (mentions, starred, organizations, settings), where Kloki GO has the
 * way to the profile.
 */
export const MenuButton = () => {
  const m = useMessages();
  const router = useRouter();
  const store = usePerAccountStore();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={m.menu.title}
      hitSlop={8}
      // Android's header puts the title right against it.
      style={Platform.OS === "android" ? { marginRight: 12 } : undefined}
      onPress={() => router.push(`/account/${store.accountId}/menu`)}
    >
      <UserAvatar userId={store.selfUserId} size={34} />
    </Pressable>
  );
};
