import Constants from "expo-constants";
import { useRouter } from "expo-router";
import {
  AtSign,
  Building2,
  ChevronRight,
  LogOut,
  Settings,
  Star,
  X,
} from "lucide-react-native";
import { Alert, Platform, Pressable, ScrollView, View } from "react-native";

import { FULL_SCREEN_SCROLL } from "@/components/ui/full-screen-scroll";
import { HeroCard } from "@/components/ui/hero-card";
import { HERO } from "@/components/ui/hero-palette";
import { ListGroup } from "@/components/ui/list-group";
import { ListRow } from "@/components/ui/list-row";
import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { useGlobalStore } from "@/features/accounts/hooks/use-global-store";
import {
  MENTIONS_NARROW,
  narrowPath,
  STARRED_NARROW,
} from "@/features/messages/helpers/narrow";
import { HeaderAction } from "@/features/navigation/components/header-action";
import { UnreadBadge } from "@/features/unreads/components/unread-badge";
import { UserAvatar } from "@/features/users/components/user-avatar";
import { interpolate } from "@/lib/i18n/interpolate";
import { useMessages } from "@/lib/i18n/use-messages";

const AVATAR_SIZE = 70;
const RING = 3;

/**
 * Everything that isn't a list of conversations, laid out as Kloki GO's
 * profile: who is signed in on the indigo card, the views of mentions and
 * starred messages, the way to settings, and signing out.
 * It is a sheet over the tabs, and what it leads to opens inside the sheet.
 */
export const MenuScreen = () => {
  const m = useMessages();
  const router = useRouter();
  const store = usePerAccountStore();
  const globalStore = useGlobalStore();
  const version = Constants.expoConfig?.version;

  const signOut = () =>
    Alert.alert(m.menu.signOut, store.realmName, [
      { text: m.channels.cancel, style: "cancel" },
      {
        text: m.menu.signOut,
        style: "destructive",
        onPress: async () => {
          await globalStore.removeAccount(store.accountId);
          router.replace("/");
        },
      },
    ]);

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      {...FULL_SCREEN_SCROLL}
      contentContainerClassName="gap-5 px-screen pb-10 pt-4"
    >
      {/* Android's bar already has the arrow back out of the sheet. */}
      {Platform.OS === "ios" ? (
        <HeaderAction
          label={m.common.close}
          sf="xmark"
          icon={X}
          onPress={() => router.dismiss()}
        />
      ) : null}

      <Pressable
        accessibilityRole="button"
        onPress={() =>
          router.push(`/account/${store.accountId}/user/${store.selfUserId}`)
        }
        className="active:opacity-90"
      >
        <HeroCard>
          <View className="flex-row items-center gap-4 py-2">
            <View
              style={{
                borderWidth: RING,
                borderColor: HERO.ring,
                borderRadius: AVATAR_SIZE / 2 + RING,
              }}
            >
              <UserAvatar userId={store.selfUserId} size={AVATAR_SIZE} />
            </View>
            <View className="min-w-0 flex-1 gap-1">
              <_Text
                numberOfLines={2}
                className="text-[19px] font-bold tracking-tight"
                style={{ color: HERO.ink }}
              >
                {store.selfFullName}
              </_Text>
              <_Text
                numberOfLines={1}
                className="text-[13.5px] font-semibold"
                style={{ color: HERO.inkSoft }}
              >
                {store.realmName} · {store.selfEmail}
              </_Text>
            </View>
            <ChevronRight size={20} color={HERO.inkSoft} />
          </View>
        </HeroCard>
      </Pressable>

      <ListGroup title={m.menu.messages}>
        <ListRow
          icon={AtSign}
          tone="primary"
          label={m.feed.mentions}
          trailing={
            <UnreadBadge count={store.unreads.countIn(MENTIONS_NARROW)} />
          }
          onPress={() =>
            router.push(narrowPath(store.accountId, MENTIONS_NARROW))
          }
        />
        <ListRow
          icon={Star}
          tone="primary"
          label={m.feed.starred}
          onPress={() =>
            router.push(narrowPath(store.accountId, STARRED_NARROW))
          }
        />
      </ListGroup>

      <ListGroup title={m.settings.title}>
        <ListRow
          icon={Building2}
          label={m.organizations.title}
          value={store.realmName}
          onPress={() =>
            router.push(`/account/${store.accountId}/menu/organizations`)
          }
        />
        <ListRow
          icon={Settings}
          label={m.menu.appSettings}
          onPress={() =>
            router.push(`/account/${store.accountId}/menu/settings`)
          }
        />
      </ListGroup>

      <ListGroup>
        <ListRow
          icon={LogOut}
          destructive
          label={m.menu.signOut}
          onPress={signOut}
        />
      </ListGroup>

      {version ? (
        <_Text variant="caption" className="pt-2 text-center">
          {interpolate(m.menu.version, { version })}
        </_Text>
      ) : null}
    </ScrollView>
  );
};
