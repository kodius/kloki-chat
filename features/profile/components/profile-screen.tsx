import { Stack, useRouter } from "expo-router";
import { Alert, Pressable, ScrollView, Switch, View } from "react-native";

import { FULL_SCREEN_SCROLL } from "@/components/ui/full-screen-scroll";
import { _Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { emojiFromCode } from "@/features/autocomplete/model/emoji-results";
import { useOpenLink } from "@/features/content/hooks/use-open-link";
import { dmNarrow, narrowPath } from "@/features/messages/helpers/narrow";
import { PresenceDot } from "@/features/presence/components/presence-dot";
import {
  localTime,
  profileFieldValues,
} from "@/features/profile/helpers/profile-fields";
import { useRemoteSetting } from "@/features/settings/hooks/use-remote-setting";
import { UserAvatar } from "@/features/users/components/user-avatar";
import { interpolate } from "@/lib/i18n/interpolate";
import { useLocale } from "@/lib/i18n/use-locale";
import { useMessages } from "@/lib/i18n/use-messages";
import { useWatch } from "@/lib/store/use-watch";

const LOCALE = { en: "en-GB", hr: "hr-HR" } as const;
const ROLE_KEYS = {
  100: "owner",
  200: "administrator",
  300: "moderator",
  400: "member",
  600: "guest",
} as const;

/**
 * Who someone is: photo, name, status, whether they are around, their role
 * and local time, the fields the organization added to profiles, and a way
 * to write to them.
 */
export const ProfileScreen = (props: { userId: number }) => {
  const m = useMessages();
  const { locale } = useLocale();
  const router = useRouter();
  const store = usePerAccountStore();
  const presence = useWatch(store.presence);
  const openLink = useOpenLink();
  const user = store.users.get(props.userId);

  if (!user) {
    return (
      <View className="flex-1 justify-center">
        <Stack.Screen options={{ title: "" }} />
        <EmptyState variant="not-found" title={m.profile.unknownUser} />
      </View>
    );
  }

  const isSelf = user.userId === store.selfUserId;
  const status = store.userStatus.get(user.userId);
  const presenceStatus = presence.statusOf(user.userId);
  const time = localTime(user.timezone, LOCALE[locale]);
  const role =
    user.role !== null && user.role in ROLE_KEYS
      ? m.profile.roles[ROLE_KEYS[user.role as keyof typeof ROLE_KEYS]]
      : null;
  const fields = profileFieldValues(
    store.customProfileFields,
    user.profileData,
  );
  const statusEmoji =
    status?.emoji?.reactionType === "unicode_emoji"
      ? emojiFromCode(status.emoji.code)
      : null;

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      {...FULL_SCREEN_SCROLL}
      contentContainerStyle={{ paddingBottom: 32 }}
    >
      <Stack.Screen options={{ title: "" }} />
      <View className="items-center gap-2 px-screen pt-4">
        <View>
          <UserAvatar userId={user.userId} size={96} />
          <PresenceDot userId={user.userId} size={22} />
        </View>
        <_Text variant="display" className="text-center">
          {user.fullName}
        </_Text>
        {status ? (
          <_Text variant="body" className="text-center">
            {statusEmoji ? `${statusEmoji} ` : ""}
            {status.text}
          </_Text>
        ) : null}
        <_Text variant="caption">
          {!user.isActive
            ? m.profile.deactivated
            : user.isBot
              ? m.profile.bot
              : m.profile.presence[presenceStatus]}
        </_Text>
      </View>

      <View className="flex-row justify-center gap-3 px-screen pt-4">
        <_Button
          onPress={() =>
            router.push(
              narrowPath(
                store.accountId,
                dmNarrow([user.userId], store.selfUserId),
              ),
            )
          }
        >
          {isSelf ? m.profile.noteToSelf : m.profile.message}
        </_Button>
        {isSelf ? (
          <_Button
            variant="secondary"
            onPress={() =>
              router.push(`/account/${store.accountId}/set-status`)
            }
          >
            {status ? m.profile.changeStatus : m.profile.setStatus}
          </_Button>
        ) : null}
      </View>

      {isSelf ? <InvisibleMode /> : null}

      <View className="mx-screen mt-6 overflow-hidden rounded-xl bg-card">
        <Field label={m.profile.email} text={user.email} />
        {role ? <Field label={m.profile.role} text={role} /> : null}
        {time ? (
          <Field
            label={m.profile.localTime}
            text={interpolate(m.profile.localTimeValue, {
              time,
              zone: user.timezone,
            })}
          />
        ) : null}
        {fields.map((field) =>
          field.value.kind === "text" ? (
            <Field key={field.id} label={field.label} text={field.value.text} />
          ) : field.value.kind === "link" ? (
            <Field
              key={field.id}
              label={field.label}
              text={field.value.text}
              onPress={() => {
                if (field.value.kind === "link") openLink(field.value.url);
              }}
            />
          ) : (
            <Field
              key={field.id}
              label={field.label}
              text={field.value.userIds
                .map((id) => store.users.get(id)?.fullName ?? `#${id}`)
                .join(", ")}
            />
          ),
        )}
      </View>
    </ScrollView>
  );
};

const Field = (props: {
  label: string;
  text: string;
  onPress?: () => void;
}) => (
  <Pressable
    disabled={!props.onPress}
    onPress={props.onPress}
    className="gap-0.5 px-4 py-2.5 active:opacity-60"
  >
    <_Text variant="caption">{props.label}</_Text>
    <_Text variant="body" className={props.onPress ? "text-primary" : ""}>
      {props.text}
    </_Text>
  </Pressable>
);

/**
 * Whether others are shown when this user is around: a setting the server
 * keeps, so the switch moves at once and goes back if the server refuses.
 */
const InvisibleMode = () => {
  const m = useMessages();
  const store = usePerAccountStore();
  const [invisible, setInvisible] = useRemoteSetting({
    serverValue: !store.presenceEnabled,
    send: (value) => store.actions.setPresenceEnabled(!value),
    onError: () => Alert.alert(m.settings.invisibleModeFailed),
  });
  return (
    <View className="mx-screen mt-6 flex-row items-center gap-3 rounded-xl bg-card px-4 py-2.5">
      <View className="flex-1">
        <_Text variant="body">{m.settings.invisibleMode}</_Text>
        <_Text variant="caption">{m.settings.invisibleModeHint}</_Text>
      </View>
      <Switch value={invisible} onValueChange={setInvisible} />
    </View>
  );
};
