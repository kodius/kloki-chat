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
      onPress={() => router.push(`/account/${store.accountId}/menu`)}
      // Android lays the title right against the leading item. iOS spaces it,
      // and puts the item on a round of glass that room here would stretch.
      className="active:opacity-70"
      style={Platform.OS === "android" ? { paddingRight: 12 } : undefined}
    >
      <UserAvatar userId={store.selfUserId} size={36} />
    </Pressable>
  );
};
