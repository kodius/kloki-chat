import { useRouter } from "expo-router";
import { Bug, Users } from "lucide-react-native";
import { FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { useRecovering } from "@/features/account-store/hooks/use-recovering";
import { conversationTitle } from "@/features/dms/helpers/conversation-title";
import type { RecentDm } from "@/features/dms/store/recent-dm-conversations";
import {
  narrowToParam,
  otherRecipientIds,
} from "@/features/messages/helpers/narrow";
import { UserAvatar } from "@/features/users/components/user-avatar";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useMessages } from "@/lib/i18n/use-messages";

const AVATAR_SIZE = 44;

/** The DM conversations, latest first; the account's home until the tabs exist. */
export const DmListScreen = () => {
  const m = useMessages();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const store = usePerAccountStore();
  const recovering = useRecovering();
  const iconColor = useThemeColor("--muted-foreground");

  const open = (entry: RecentDm) =>
    router.push(
      `/account/${store.accountId}/dm/${narrowToParam(entry.narrow)}`,
    );

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center gap-3 px-screen pb-2 pt-3">
        <View className="flex-1">
          <_Text variant="caption">{store.realmName}</_Text>
          <_Text variant="display">{m.dms.title}</_Text>
        </View>
        {recovering ? (
          <View className="size-2.5 rounded-full bg-amber" />
        ) : null}
        <Pressable
          accessibilityLabel={m.account.debug}
          hitSlop={12}
          onPress={() => router.push(`/account/${store.accountId}/debug`)}
        >
          <Bug size={22} color={iconColor} />
        </Pressable>
      </View>

      <FlatList
        data={store.recentDms.sorted}
        keyExtractor={(entry) => entry.narrow.key}
        contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
        ListEmptyComponent={
          <_Text variant="muted" className="px-screen pt-8 text-center">
            {m.dms.empty}
          </_Text>
        }
        renderItem={({ item }) => {
          const others = otherRecipientIds(item.narrow, store.selfUserId);
          return (
            <Pressable
              onPress={() => open(item)}
              className="flex-row items-center gap-3 px-screen py-3 active:bg-card"
            >
              {others.length > 1 ? (
                <View
                  className="items-center justify-center rounded-full bg-primary-100"
                  style={{ width: AVATAR_SIZE, height: AVATAR_SIZE }}
                >
                  <Users size={20} color={iconColor} />
                </View>
              ) : (
                <UserAvatar
                  userId={others[0] ?? store.selfUserId}
                  size={AVATAR_SIZE}
                />
              )}
              <_Text variant="subheading" className="flex-1" numberOfLines={1}>
                {conversationTitle(store, item.narrow, m.dms.you)}
              </_Text>
            </Pressable>
          );
        }}
      />
    </View>
  );
};
