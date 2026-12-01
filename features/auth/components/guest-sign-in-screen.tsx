import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, TextInput, View } from "react-native";

import { FULL_SCREEN_SCROLL } from "@/components/ui/full-screen-scroll";
import { _Button } from "@/components/ui/button";
import { _Text } from "@/components/ui/text";
import { globalStore } from "@/features/accounts/store/global-store";
import { guestRealmUrl } from "@/features/auth/helpers/guest-realm";
import { useThemeColor } from "@/hooks/use-theme-color";
import { KLOKI_WEB_HOST } from "@/lib/env";
import { FONT_FAMILY } from "@/lib/fonts";
import { useMessages } from "@/lib/i18n/use-messages";
import { ApiError } from "@/lib/zulip/api-error";
import { createZulipApi } from "@/lib/zulip/api-client";
import {
  fetchApiKey,
  getServerSettings,
} from "@/lib/zulip/routes/server-settings";

/** What a bare organization name is completed with, per the build's Kloki. */
const HOST_SUFFIX = KLOKI_WEB_HOST.includes("dev.")
  ? ".chat.dev.kloki.app"
  : ".chat.kloki.app";

/**
 * Sign-in for a guest: someone invited to a company's chat who has no Kloki
 * account, and so an e-mail and a password of the chat's own. Only to a
 * Kloki chat realm.
 */
export const GuestSignInScreen = () => {
  const m = useMessages();
  const router = useRouter();
  const foreground = useThemeColor("--foreground");
  const muted = useThemeColor("--muted-foreground");
  const [organization, setOrganization] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const realmUrl = guestRealmUrl(organization, HOST_SUFFIX);
  const ready = realmUrl !== null && email.trim() !== "" && password !== "";

  const signIn = async () => {
    if (!realmUrl) return;
    setBusy(true);
    setError(null);
    try {
      const api = createZulipApi({ realmUrl });
      const settings = await getServerSettings(api);
      const key = await fetchApiKey(api, {
        username: email.trim(),
        password,
      });
      const account = await globalStore.insertAccount({
        realmUrl,
        realmName: settings.realm_name,
        realmIcon: settings.realm_icon,
        userId: key.userId,
        email: key.email,
        zulipVersion: settings.zulip_version,
        zulipFeatureLevel: settings.zulip_feature_level,
        apiKey: key.apiKey,
      });
      router.dismissAll();
      router.replace(`/account/${account.id}`);
    } catch (cause) {
      setError(
        cause instanceof ApiError && cause.kind === "zulip"
          ? m.guest.wrongCredentials
          : cause instanceof ApiError && cause.kind === "network"
            ? m.guest.unreachable
            : m.guest.failed,
      );
      setBusy(false);
    }
  };

  const input = "h-12 rounded-xl bg-card px-4 text-base";
  const inputStyle = { fontFamily: FONT_FAMILY, color: foreground };

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentInsetAdjustmentBehavior="automatic"
      {...FULL_SCREEN_SCROLL}
      contentContainerStyle={{ padding: 16, gap: 12 }}
    >
      <Stack.Screen options={{ title: m.guest.title }} />
      <_Text variant="muted">{m.guest.description}</_Text>

      <View className="gap-1">
        <_Text variant="label">{m.guest.organization}</_Text>
        <TextInput
          value={organization}
          onChangeText={setOrganization}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder={`kodius${HOST_SUFFIX}`}
          placeholderTextColor={muted}
          className={input}
          style={inputStyle}
        />
        {organization.trim() !== "" && realmUrl === null ? (
          <_Text variant="destructive">{m.guest.organizationInvalid}</_Text>
        ) : null}
      </View>
      <View className="gap-1">
        <_Text variant="label">{m.guest.email}</_Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          keyboardType="email-address"
          textContentType="username"
          className={input}
          style={inputStyle}
        />
      </View>
      <View className="gap-1">
        <_Text variant="label">{m.guest.password}</_Text>
        <TextInput
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
          textContentType="password"
          onSubmitEditing={() => void signIn()}
          className={input}
          style={inputStyle}
        />
      </View>

      {error ? <_Text variant="destructive">{error}</_Text> : null}
      <_Button loading={busy} disabled={!ready} onPress={() => void signIn()}>
        {m.guest.signIn}
      </_Button>
    </ScrollView>
  );
};
