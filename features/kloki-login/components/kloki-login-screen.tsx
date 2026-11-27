import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Linking, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { _Button } from "@/components/ui/button";
import { _Text } from "@/components/ui/text";
import { notifyHoneybadger } from "@/features/error-reporting/helpers/honeybadger";
import { klokiLoginLink } from "@/features/kloki-login/helpers/kloki-login-link";
import { signInWithLink } from "@/features/kloki-login/helpers/sign-in-with-link";
import { finishWebSignIn } from "@/features/kloki-login/helpers/web-sign-in";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useMessages } from "@/lib/i18n/use-messages";
import { isApiError } from "@/lib/zulip/api-error";

/** Kloki GO, to go back to when its link didn't work. */
const KLOKI_GO_URL = "klokimobile://";

type Params = { realm?: string; token?: string; session?: string };

/**
 * Where a sign-in link lands (`konvo://kloki-login?realm=…&token=…`), from
 * Kloki GO or from Kloki's web sign-in. Signs in without showing anything but
 * a spinner; on failure, offers the ways out.
 */
export const KlokiLoginScreen = () => {
  const m = useMessages();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const spinner = useThemeColor("--primary");
  const params = useLocalSearchParams<Params>();
  const [failed, setFailed] = useState(false);

  const { realm, token, session } = params;

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      const link = klokiLoginLink({ realm, token, session });
      if (!link) {
        setFailed(true);
        return;
      }
      try {
        await finishWebSignIn(link);
        const account = await signInWithLink(link);
        if (!cancelled) router.replace(`/account/${account.id}`);
      } catch (error) {
        // An expired token or no network is the user's to retry; anything
        // else is ours to hear about.
        const expected =
          isApiError(error) &&
          (error.kind === "network" || error.kind === "zulip");
        if (!expected) notifyHoneybadger(error, { stage: "kloki-login" });
        if (!cancelled) setFailed(true);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [realm, token, session, router]);

  if (!failed) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-background">
        <ActivityIndicator color={spinner} />
        <_Text variant="muted">{m.klokiLogin.signingIn}</_Text>
      </View>
    );
  }

  return (
    <View
      className="flex-1 bg-background px-screen"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom + 24 }}
    >
      <View className="flex-1 items-center justify-center gap-3">
        <_Text variant="title" className="text-center">
          {m.klokiLogin.failedTitle}
        </_Text>
        <_Text variant="muted" className="text-center">
          {m.klokiLogin.failedMessage}
        </_Text>
      </View>
      <View className="gap-3">
        <_Button onPress={() => router.replace("/")}>
          {m.klokiLogin.signInHere}
        </_Button>
        <_Button
          variant="secondary"
          onPress={() => Linking.openURL(KLOKI_GO_URL)}
        >
          {m.klokiLogin.backToKlokiGo}
        </_Button>
      </View>
    </View>
  );
};
