import { useRouter } from "expo-router";
import { MessageCircle, SquarePen, Users } from "lucide-react-native";
import { FlatList, Pressable, View } from "react-native";

import { FULL_SCREEN_SCROLL } from "@/components/ui/full-screen-scroll";
import { EmptyState } from "@/components/ui/empty-state";
import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { conversationTitle } from "@/features/dms/helpers/conversation-title";
import type { RecentDm } from "@/features/dms/store/recent-dm-conversations";
import {
  narrowPath,
  otherRecipientIds,
} from "@/features/messages/helpers/narrow";
import { HeaderAction } from "@/features/navigation/components/header-action";
import { PresenceDot } from "@/features/presence/components/presence-dot";
import { UnreadBadge } from "@/features/unreads/components/unread-badge";
import { UserAvatar } from "@/features/users/components/user-avatar";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useMessages } from "@/lib/i18n/use-messages";

const AVATAR_SIZE = 44;

/** The DM conversations, latest first, each with its unread count. */
export const DmListScreen = () => {
  const m = useMessages();
  const router = useRouter();
  const store = usePerAccountStore();
  const iconColor = useThemeColor("--muted-foreground");

  const open = (entry: RecentDm) =>
    router.push(narrowPath(store.accountId, entry.narrow));

  return (
    <>
      <HeaderAction
        label={m.newDm.title}
        sf="square.and.pencil"
        icon={SquarePen}
        onPress={() => router.push(`/account/${store.accountId}/new-dm`)}
      />
      <FlatList
        data={store.recentDms.sorted}
        keyExtractor={(entry) => entry.narrow.key}
        contentInsetAdjustmentBehavior="automatic"
        {...FULL_SCREEN_SCROLL}
        contentContainerStyle={{ paddingBottom: 24 }}
        ListEmptyComponent={
          <EmptyState
            variant="first-use"
            icon={MessageCircle}
            motif="team"
            title={m.dms.empty}
            description={m.dms.emptyDescription}
          />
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
                <View>
                  <UserAvatar
                    userId={others[0] ?? store.selfUserId}
                    size={AVATAR_SIZE}
                  />
                  <PresenceDot userId={others[0] ?? store.selfUserId} />
                </View>
              )}
              <_Text variant="subheading" className="flex-1" numberOfLines={1}>
                {conversationTitle(store, item.narrow, m.dms.you)}
              </_Text>
              <UnreadBadge
                count={store.unreads.countInNarrow(item.narrow.key)}
              />
            </Pressable>
          );
        }}
      />
    </>
  );
};
