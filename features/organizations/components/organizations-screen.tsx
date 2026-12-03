import { Stack, useRouter } from "expo-router";
import { Check } from "lucide-react-native";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  View,
} from "react-native";

import { FULL_SCREEN_SCROLL } from "@/components/ui/full-screen-scroll";
import { _Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { _Text } from "@/components/ui/text";
import { useGlobalStore } from "@/features/accounts/hooks/use-global-store";
import type { Account } from "@/features/accounts/types/account";
import { klokiLoginLink } from "@/features/kloki-login/helpers/kloki-login-link";
import { signInWithLink } from "@/features/kloki-login/helpers/sign-in-with-link";
import { beginWebSignIn } from "@/features/kloki-login/helpers/web-sign-in";
import {
  getKlokiProfiles,
  KlokiApiError,
  postChatLoginToken,
  switchKlokiProfile,
  type KlokiProfile,
} from "@/features/organizations/api/kloki-api";
import { sessionUserId } from "@/features/organizations/helpers/session-user";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useMessages } from "@/lib/i18n/use-messages";

type Profiles =
  | { status: "loading" }
  | { status: "failed" }
  | { status: "loaded"; profiles: KlokiProfile[] };

/**
 * The organizations a person can be in: the ones signed in on this device,
 * to move between, and the companies they have in Kloki, to sign in to
 * with a tap. Also where a guest signs in, and where an account is removed.
 */
export const OrganizationsScreen = (props: {
  /** The account the screen was opened from; null from the sign-in screen. */
  currentAccountId: number | null;
}) => {
  const m = useMessages();
  const router = useRouter();
  const store = useGlobalStore();
  const primary = useThemeColor("--primary");
  const muted = useThemeColor("--muted-foreground");
  const session = store.klokiSession;
  const [profiles, setProfiles] = useState<Profiles>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [switching, setSwitching] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    getKlokiProfiles(session)
      .then((loaded) => {
        if (!cancelled) setProfiles({ status: "loaded", profiles: loaded });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        // Signed out of Kloki, or expired: offer signing in again.
        if (error instanceof KlokiApiError && error.sessionRefused) {
          void store.setKlokiSession(null);
        } else setProfiles({ status: "failed" });
      });
    return () => {
      cancelled = true;
    };
  }, [session, attempt, store]);

  const goTo = (account: Account) => {
    router.dismissAll();
    router.replace(`/account/${account.id}`);
  };

  const openCompany = async (profile: KlokiProfile) => {
    if (!session) return;
    setSwitching(profile.userId);
    try {
      const profileSession = await switchKlokiProfile(session, profile.userId);
      await store.setKlokiSession(profileSession);
      const login = await postChatLoginToken(profileSession);
      const link = klokiLoginLink({
        realm: login.realmUrl,
        token: login.token,
      });
      if (!link) throw new Error("not a Kloki realm");
      goTo(await signInWithLink(link));
    } catch (error) {
      if (error instanceof KlokiApiError && error.sessionRefused) {
        await store.setKlokiSession(null);
      } else Alert.alert(m.organizations.switchFailed);
    } finally {
      setSwitching(null);
    }
  };

  const signOut = (account: Account) =>
    Alert.alert(m.menu.signOut, account.realmName, [
      { text: m.channels.cancel, style: "cancel" },
      {
        text: m.menu.signOut,
        style: "destructive",
        onPress: async () => {
          await store.removeAccount(account.id);
          if (account.id === props.currentAccountId) {
            router.dismissAll();
            router.replace("/");
          }
        },
      },
    ]);

  const currentCompany = session ? sessionUserId(session) : null;

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      {...FULL_SCREEN_SCROLL}
      contentContainerStyle={{ paddingBottom: 32 }}
    >
      <Stack.Screen options={{ title: m.organizations.title }} />

      {store.accounts.length > 0 ? (
        <>
          <_Text variant="eyebrow" className="px-screen pb-1 pt-4">
            {m.organizations.onThisDevice}
          </_Text>
          <View className="mx-screen overflow-hidden rounded-xl bg-card">
            {store.accounts.map((account) => (
              <Pressable
                key={account.id}
                accessibilityRole="button"
                onPress={() => goTo(account)}
                onLongPress={() => signOut(account)}
                className="min-h-14 flex-row items-center gap-3 px-4 py-2 active:opacity-60"
              >
                <View className="flex-1">
                  <_Text variant="subheading" numberOfLines={1}>
                    {account.realmName}
                  </_Text>
                  <_Text variant="caption" numberOfLines={1}>
                    {account.email}
                  </_Text>
                </View>
                {account.id === props.currentAccountId ? (
                  <Check size={20} color={primary} />
                ) : null}
              </Pressable>
            ))}
          </View>
          <_Text variant="caption" className="px-screen pt-2">
            {m.organizations.signOutHint}
          </_Text>
        </>
      ) : null}

      <_Text variant="eyebrow" className="px-screen pb-1 pt-6">
        {m.organizations.inKloki}
      </_Text>
      {!session ? (
        <View className="gap-3 px-screen">
          <_Text variant="muted">{m.organizations.noSession}</_Text>
          <_Button variant="secondary" onPress={() => void beginWebSignIn()}>
            {m.signIn.withKloki}
          </_Button>
        </View>
      ) : profiles.status === "loading" ? (
        <ActivityIndicator color={muted} className="py-6" />
      ) : profiles.status === "failed" ? (
        <View className="gap-3 px-screen">
          <_Text variant="muted">{m.organizations.loadFailed}</_Text>
          <_Button
            variant="secondary"
            onPress={() => {
              setProfiles({ status: "loading" });
              setAttempt((count) => count + 1);
            }}
          >
            {m.common.retry}
          </_Button>
        </View>
      ) : profiles.profiles.length === 0 ? (
        <EmptyState size="inline" title={m.organizations.noCompanies} />
      ) : (
        <View className="mx-screen overflow-hidden rounded-xl bg-card">
          {profiles.profiles.map((profile) => (
            <Pressable
              key={profile.userId}
              accessibilityRole="button"
              disabled={switching !== null}
              onPress={() => void openCompany(profile)}
              className="min-h-12 flex-row items-center gap-3 px-4 py-2 active:opacity-60"
            >
              <_Text variant="subheading" numberOfLines={1} className="flex-1">
                {profile.companyName}
              </_Text>
              {switching === profile.userId ? (
                <ActivityIndicator color={muted} />
              ) : profile.userId === currentCompany ? (
                <_Text variant="caption">{m.organizations.current}</_Text>
              ) : null}
            </Pressable>
          ))}
        </View>
      )}

      <View className="px-screen pt-8">
        <_Button variant="secondary" onPress={() => router.push("/guest")}>
          {m.guest.title}
        </_Button>
      </View>
    </ScrollView>
  );
};
