import * as Clipboard from "expo-clipboard";
import Constants from "expo-constants";
import { Stack, useRouter } from "expo-router";
import {
  BellRing,
  BookOpenCheck,
  FileText,
  Globe,
  Info,
  Languages,
  MessageSquareDot,
  Palette,
  Wrench,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import { Alert, ScrollView } from "react-native";

import { FULL_SCREEN_SCROLL } from "@/components/ui/full-screen-scroll";
import { ListGroup } from "@/components/ui/list-group";
import { ListRow } from "@/components/ui/list-row";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { getFcmToken } from "@/features/push/helpers/fcm";
import {
  BROWSER_SETTINGS,
  THEME_SETTINGS,
  VIEWS_SETTINGS,
} from "@/features/settings/helpers/narrow-settings";
import { useSettings } from "@/features/settings/hooks/use-settings";
import { settingsStore } from "@/features/settings/store/settings-store";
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
      contentContainerClassName="gap-5 px-screen pb-10 pt-4"
    >
      <Stack.Screen options={{ title: m.settings.title }} />

      <ListGroup title={m.settings.appearance}>
        <ListRow
          icon={Palette}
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
        <ListRow
          icon={Languages}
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
      </ListGroup>

      <ListGroup title={m.menu.reading}>
        {(["visitFirstUnread", "markReadOnScroll"] as const).map((key) => (
          <ListRow
            key={key}
            icon={key === "visitFirstUnread" ? MessageSquareDot : BookOpenCheck}
            label={m.menu[key]}
            sub={m.menu[settings[key]]}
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
      </ListGroup>

      <ListGroup title={m.menu.links}>
        <ListRow
          icon={Globe}
          label={m.menu.browser}
          sub={m.menu[settings.browser]}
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
      </ListGroup>

      <ListGroup title={m.settings.notifications}>
        <ListRow
          icon={BellRing}
          label={m.settings.pushToken}
          chevron={false}
          sub={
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
      </ListGroup>

      <ListGroup title={m.settings.about}>
        <ListRow
          icon={Info}
          label={m.settings.version}
          chevron={false}
          value={build ? `${version} (${build})` : version}
          onPress={() => {
            void Clipboard.setStringAsync(version);
            Alert.alert(m.settings.copied);
          }}
        />
        <ListRow
          icon={FileText}
          label={m.settings.licenses}
          onPress={() =>
            router.push(`/account/${store.accountId}/menu/licenses`)
          }
        />
        <ListRow
          icon={Wrench}
          label={m.menu.debug}
          onPress={() => router.push(`/account/${store.accountId}/menu/debug`)}
        />
      </ListGroup>
    </ScrollView>
  );
};
