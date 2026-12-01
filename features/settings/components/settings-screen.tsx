import * as Clipboard from "expo-clipboard";
import Constants from "expo-constants";
import { Stack, useRouter } from "expo-router";
import { ChevronRight } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";

import { FULL_SCREEN_SCROLL } from "@/components/ui/full-screen-scroll";
import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { getFcmToken } from "@/features/push/helpers/fcm";
import {
  BROWSER_SETTINGS,
  THEME_SETTINGS,
  VIEWS_SETTINGS,
} from "@/features/settings/helpers/narrow-settings";
import { useSettings } from "@/features/settings/hooks/use-settings";
import { settingsStore } from "@/features/settings/store/settings-store";
import { useThemeColor } from "@/hooks/use-theme-color";
import type { Lang } from "@/lib/i18n/types";
import { useLocale } from "@/lib/i18n/use-locale";
import { useMessages } from "@/lib/i18n/use-messages";
import { chooseOption } from "@/lib/native/choose-option";

const LANGUAGES: { value: Lang; label: string }[] = [
  { value: "hr", label: "Hrvatski" },
  { value: "en", label: "English" },
];

type PushToken =
  | { status: "loading" }
  | { status: "unavailable" }
  | { status: "ready"; token: string };

/**
 * How the app looks and behaves on this device: theme, language, how lists
 * open and mark as read, where links open; and what there is to know about
 * it: its notification token, its version, what it is built from.
 */
export const SettingsScreen = () => {
  const m = useMessages();
  const router = useRouter();
  const store = usePerAccountStore();
  const settings = useSettings();
  const { locale, applyLocale } = useLocale();
  const [pushToken, setPushToken] = useState<PushToken>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    getFcmToken()
      .then((token) => {
        if (!cancelled) setPushToken({ status: "ready", token });
      })
      .catch(() => {
        if (!cancelled) setPushToken({ status: "unavailable" });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const version = Constants.expoConfig?.version ?? "";
  const build =
    Constants.expoConfig?.ios?.buildNumber ??
    String(Constants.expoConfig?.android?.versionCode ?? "");

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      {...FULL_SCREEN_SCROLL}
      contentContainerStyle={{ paddingBottom: 32 }}
    >
      <Stack.Screen options={{ title: m.settings.title }} />

      <Section title={m.settings.appearance}>
        <Row
          label={m.settings.theme}
          value={m.settings.themes[settings.theme]}
          onPress={() =>
            chooseOption({
              title: m.settings.theme,
              options: THEME_SETTINGS.map((value) => ({
                label: m.settings.themes[value],
                value,
              })),
              cancelLabel: m.channels.cancel,
              onChoose: (value) => settingsStore.set("theme", value),
            })
          }
        />
        <Row
          label={m.settings.language}
          value={LANGUAGES.find((language) => language.value === locale)?.label}
          onPress={() =>
            chooseOption({
              title: m.settings.language,
              options: LANGUAGES,
              cancelLabel: m.channels.cancel,
              onChoose: (value) => void applyLocale(value),
            })
          }
        />
      </Section>

      <Section title={m.menu.reading}>
        {(["visitFirstUnread", "markReadOnScroll"] as const).map((key) => (
          <Row
            key={key}
            label={m.menu[key]}
            value={m.menu[settings[key]]}
            onPress={() =>
              chooseOption({
                title: m.menu[key],
                message: m.menu.conversationsHint,
                options: VIEWS_SETTINGS.map((value) => ({
                  label: m.menu[value],
                  value,
                })),
                cancelLabel: m.channels.cancel,
                onChoose: (value) => settingsStore.set(key, value),
              })
            }
          />
        ))}
      </Section>

      <Section title={m.menu.links}>
        <Row
          label={m.menu.browser}
          value={m.menu[settings.browser]}
          onPress={() =>
            chooseOption({
              title: m.menu.browser,
              options: BROWSER_SETTINGS.map((value) => ({
                label: m.menu[value],
                value,
              })),
              cancelLabel: m.channels.cancel,
              onChoose: (value) => settingsStore.set("browser", value),
            })
          }
        />
      </Section>

      <Section title={m.settings.notifications}>
        <Row
          label={m.settings.pushToken}
          value={
            pushToken.status === "ready"
              ? pushToken.token
              : pushToken.status === "loading"
                ? m.settings.pushTokenLoading
                : m.settings.pushTokenUnavailable
          }
          onPress={
            pushToken.status === "ready"
              ? () => {
                  void Clipboard.setStringAsync(pushToken.token);
                  Alert.alert(m.settings.copied);
                }
              : undefined
          }
        />
      </Section>

      <Section title={m.settings.about}>
        <Row
          label={m.settings.version}
          value={build ? `${version} (${build})` : version}
          onPress={() => {
            void Clipboard.setStringAsync(version);
            Alert.alert(m.settings.copied);
          }}
        />
        <Row
          label={m.settings.licenses}
          chevron
          onPress={() => router.push(`/account/${store.accountId}/licenses`)}
        />
        <Row
          label={m.menu.debug}
          chevron
          onPress={() => router.push(`/account/${store.accountId}/debug`)}
        />
      </Section>
    </ScrollView>
  );
};

const Section = (props: { title: string; children: React.ReactNode }) => (
  <View className="mt-5">
    <_Text variant="eyebrow" className="px-screen pb-1">
      {props.title}
    </_Text>
    <View className="mx-screen overflow-hidden rounded-xl bg-card">
      {props.children}
    </View>
  </View>
);

const Row = (props: {
  label: string;
  value?: string;
  chevron?: boolean;
  onPress?: () => void;
}) => {
  const muted = useThemeColor("--muted-foreground");
  return (
    <Pressable
      accessibilityRole="button"
      disabled={!props.onPress}
      onPress={props.onPress}
      className="min-h-12 flex-row items-center gap-3 px-4 py-2.5 active:opacity-60"
    >
      <View className="flex-1">
        <_Text variant="body" className="text-[15px] font-bold">
          {props.label}
        </_Text>
        {props.value ? (
          <_Text variant="caption" numberOfLines={2}>
            {props.value}
          </_Text>
        ) : null}
      </View>
      {props.chevron ? <ChevronRight size={16} color={muted} /> : null}
    </Pressable>
  );
};
