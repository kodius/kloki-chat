import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { AppState, Platform, useColorScheme } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import "react-native-reanimated";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { fadeScreenLayout } from "@/components/ui/screen-fade";
import { globalStore } from "@/features/accounts/store/global-store";
import { initHoneybadger } from "@/features/error-reporting/helpers/honeybadger";
import { usePush } from "@/features/push/hooks/use-push";
import { useIncomingShare } from "@/features/share/hooks/use-incoming-share";
import { AnimatedSplash } from "@/features/splash/components/animated-splash";
import { SPLASH_COLORS } from "@/features/splash/helpers/splash-geometry";
import { settingsStore } from "@/features/settings/store/settings-store";
import { cleanUpAfterFlutter } from "@/features/upgrade/helpers/flutter-upgrade";
import { useThemeColor } from "@/hooks/use-theme-color";
import { I18nProvider } from "@/lib/i18n/i18n-context";
import { OptionSheet } from "@/lib/native/option-sheet";
import { resolveInitialLocale } from "@/lib/i18n/resolve-initial-locale";
import type { Lang } from "@/lib/i18n/types";

import "../global.css";

// Module scope, so the global JS/native error handlers are in place before any
// of the app's own module side effects can throw.
initHoneybadger();

export { HoneybadgerErrorBoundary as ErrorBoundary } from "@/features/error-reporting/components/honeybadger-error-boundary";

SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ fade: true, duration: 250 });

export default function RootLayout() {
  const [initialLocale, setInitialLocale] = useState<Lang | null>(null);
  const scheme = useColorScheme();

  useEffect(() => {
    // The first screen depends on all three: which language, whether anyone
    // is signed in, and how lists should open.
    Promise.all([
      resolveInitialLocale(),
      globalStore
        .load()
        .then(() => cleanUpAfterFlutter(globalStore.accounts.length > 0)),
      settingsStore.load(),
    ]).then(([locale]) => setInitialLocale(locale));
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") globalStore.wakeAll();
    });
    return () => subscription.remove();
  }, []);

  // The animated splash lets the native one go, and outlives the loading:
  // the screens mount under it and draw before it opens onto them.
  const [splashGone, setSplashGone] = useState(false);
  const splashColors = SPLASH_COLORS[scheme === "dark" ? "dark" : "light"];

  return (
    <GestureHandlerRootView
      style={{
        flex: 1,
        backgroundColor: splashGone ? undefined : splashColors.background,
      }}
    >
      {initialLocale ? (
        <SafeAreaProvider>
          <KeyboardProvider>
            <I18nProvider initialLocale={initialLocale}>
              <RootLayoutNav />
            </I18nProvider>
          </KeyboardProvider>
        </SafeAreaProvider>
      ) : null}
      {splashGone ? null : (
        <AnimatedSplash
          ready={initialLocale !== null}
          colors={splashColors}
          onFinish={() => setSplashGone(true)}
        />
      )}
    </GestureHandlerRootView>
  );
}

const RootLayoutNav = () => {
  usePush();
  useIncomingShare();
  const scheme = useColorScheme();
  const background = useThemeColor("--background");
  const base = scheme === "dark" ? DarkTheme : DefaultTheme;
  const theme = { ...base, colors: { ...base.colors, background } };

  return (
    <ThemeProvider value={theme}>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <Stack
        screenLayout={fadeScreenLayout}
        screenOptions={{
          headerBackButtonDisplayMode: "minimal",
          headerShadowVisible: false,
          contentStyle: { backgroundColor: background },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen
          name="(auth)"
          options={{ headerShown: false, animation: "fade" }}
        />
        <Stack.Screen
          name="kloki-login"
          options={{ headerShown: false, animation: "fade" }}
        />
        <Stack.Screen name="guest" options={{ presentation: "modal" }} />
        <Stack.Screen name="share" />
        <Stack.Screen
          name="account/[accountId]"
          options={{ headerShown: false, animation: "fade" }}
        />
      </Stack>
      {Platform.OS === "android" ? <OptionSheet /> : null}
    </ThemeProvider>
  );
};
