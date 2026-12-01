import { useRouter } from "expo-router";
import {
  AtSign,
  ChevronRight,
  Star,
  type LucideIcon,
} from "lucide-react-native";
import { Alert, Pressable, ScrollView, View } from "react-native";

import { FULL_SCREEN_SCROLL } from "@/components/ui/full-screen-scroll";
import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { useGlobalStore } from "@/features/accounts/hooks/use-global-store";
import {
  MENTIONS_NARROW,
  narrowPath,
  STARRED_NARROW,
} from "@/features/messages/helpers/narrow";
import { UnreadBadge } from "@/features/unreads/components/unread-badge";
import { UserAvatar } from "@/features/users/components/user-avatar";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useMessages } from "@/lib/i18n/use-messages";

/**
 * Everything that isn't a list of conversations: who is signed in, the views
 * of mentions and starred messages, how lists behave, and signing out.
 */
export const MenuScreen = () => {
  const m = useMessages();
  const router = useRouter();
  const store = usePerAccountStore();
  const globalStore = useGlobalStore();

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
      contentContainerStyle={{ paddingBottom: 32 }}
    >
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          router.push(`/account/${store.accountId}/user/${store.selfUserId}`)
        }
        className="flex-row items-center gap-3 px-screen py-3 active:opacity-60"
      >
        <UserAvatar userId={store.selfUserId} size={52} />
        <View className="flex-1">
          <_Text variant="heading" numberOfLines={1}>
            {store.selfFullName}
          </_Text>
          <_Text variant="caption" numberOfLines={1}>
            {store.realmName} · {store.selfEmail}
          </_Text>
        </View>
      </Pressable>

      <Section>
        <Row
          icon={AtSign}
          label={m.feed.mentions}
          trailing={
            <UnreadBadge count={store.unreads.countIn(MENTIONS_NARROW)} />
          }
          onPress={() =>
            router.push(narrowPath(store.accountId, MENTIONS_NARROW))
          }
        />
        <Row
          icon={Star}
          label={m.feed.starred}
          onPress={() =>
            router.push(narrowPath(store.accountId, STARRED_NARROW))
          }
        />
      </Section>

      <Section>
        <Row
          label={m.organizations.title}
          value={store.realmName}
          onPress={() =>
            router.push(`/account/${store.accountId}/organizations`)
          }
        />
      </Section>

      <Section>
        <Row
          label={m.settings.title}
          onPress={() => router.push(`/account/${store.accountId}/settings`)}
        />
        <Row label={m.menu.signOut} destructive onPress={signOut} />
      </Section>
    </ScrollView>
  );
};

const Section = (props: { title?: string; children: React.ReactNode }) => (
  <View className="mt-5">
    {props.title ? (
      <_Text variant="eyebrow" className="px-screen pb-1">
        {props.title}
      </_Text>
    ) : null}
    <View className="mx-screen overflow-hidden rounded-xl bg-card">
      {props.children}
    </View>
  </View>
);

const Row = (props: {
  label: string;
  icon?: LucideIcon;
  /** The current choice, for a row that changes a setting. */
  value?: string;
  trailing?: React.ReactNode;
  destructive?: boolean;
  onPress: () => void;
}) => {
  const muted = useThemeColor("--muted-foreground");
  const primary = useThemeColor("--primary");
  const Icon = props.icon;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={props.onPress}
      className="min-h-12 flex-row items-center gap-3 px-4 py-2.5 active:opacity-60"
    >
      {/* Kloki GO's row: the icon on a tinted tile, the name in bold. */}
      {Icon ? (
        <View className="h-9 w-9 items-center justify-center rounded-xl bg-accent">
          <Icon size={18} color={primary} />
        </View>
      ) : null}
      <View className="flex-1">
        <_Text
          variant={props.destructive ? "destructive" : "body"}
          className="text-[15px] font-bold"
        >
          {props.label}
        </_Text>
        {props.value ? <_Text variant="caption">{props.value}</_Text> : null}
      </View>
      {props.trailing}
      {props.destructive ? null : <ChevronRight size={16} color={muted} />}
    </Pressable>
  );
};
