import Honeybadger from "@honeybadger-io/react-native";
import Constants from "expo-constants";
import { Platform } from "react-native";

import { ENVIRONMENT, HONEYBADGER_API_KEY } from "@/lib/env";

// Honeybadger de-minifies a stack trace by matching the notice's revision
// against an uploaded source map, so this has to stay in lockstep with the
// --revision that the deploy script passes to honeybadger-upload-sourcemaps.
// Both read the marketing version out of app.json.
const REVISION = Constants.expoConfig?.version ?? "unknown";

// The store build, which the revision above does NOT identify: fastlane bumps
// ios.buildNumber / android.versionCode on every upload while the marketing
// version stays put, so 3.7 shipped as three different bundles. Without this in
// the context a fault cannot be tied to a build, and an old install reporting a
// bug that was fixed weeks ago reads exactly like a live one — which is how the
// 21.09. outside_geofence fault cost an afternoon.
const APP_BUILD =
  Platform.select({
    ios: Constants.expoConfig?.ios?.buildNumber,
    android: Constants.expoConfig?.android?.versionCode?.toString(),
  }) ?? "unknown";

// Honeybadger.clear() (sign-out) wipes the whole store, so this is re-applied
// there rather than set once at init.
const setBuildContext = () => {
  Honeybadger.setContext({ app_version: REVISION, app_build: APP_BUILD });
};

// Honeybadger's built-in dev guard keys off `environment`, which reads
// "staging" on a local Metro build just as it does on a TestFlight staging
// build. __DEV__ is the only thing that separates the two, so gate on it.
const REPORT_DATA = !__DEV__;

export const initHoneybadger = () => {
  // A silently disabled error reporter is worse than none — you think crashes
  // are being tracked while nothing is. console.error surfaces this as a red
  // LogBox overlay in dev and lands in device logs on a real build.
  if (!HONEYBADGER_API_KEY) {
    console.error(
      "[Honeybadger] EXPO_PUBLIC_HONEYBADGER_API_KEY is not set — crash reporting is DISABLED. Add it to .env (and .env.production for release builds).",
    );
    return;
  }

  Honeybadger.configure({
    apiKey: HONEYBADGER_API_KEY,
    environment: ENVIRONMENT,
    revision: REVISION,
    reportData: REPORT_DATA,
  });

  setBuildContext();
};

// Takes `unknown` because most call sites are catch blocks, where TypeScript
// types the caught value as unknown and a throw is not guaranteed to be an Error.
const toError = (value: unknown): Error =>
  value instanceof Error
    ? value
    : new Error(`Non-Error thrown: ${String(value)}`);

// `context` is merged into the global context (user id/email/company), not a
// replacement for it — see Client.makeNotice.
export const notifyHoneybadger = (
  error: unknown,
  context?: Record<string, unknown>,
) => {
  Honeybadger.notify(toError(error), context ? { context } : undefined);
};

type HoneybadgerUser = {
  id: number;
  email: string;
  realmUrl: string;
};

export type HoneybadgerStatus = {
  hasApiKey: boolean;
  environment: string;
  revision: string;
  build: string;
  reporting: boolean;
};

export const getHoneybadgerStatus = (): HoneybadgerStatus => ({
  hasApiKey: Boolean(HONEYBADGER_API_KEY),
  environment: ENVIRONMENT,
  revision: REVISION,
  build: APP_BUILD,
  reporting: REPORT_DATA,
});

// Deliberately ignores REPORT_DATA. A test button that quietly does nothing on
// a dev build tells you nothing about whether the integration works, which is
// the only reason to press it. notify() evaluates its preconditions
// synchronously, so restoring the flag on the next line is safe.
export const sendHoneybadgerTestError = (): Promise<string> =>
  new Promise((resolve, reject) => {
    Honeybadger.configure({ reportData: true });
    Honeybadger.notify(new Error("Test error from Kloki Chat dev tools"), {
      context: { source: "dev-tools" },
      afterNotify: (error, notice) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(notice?.id ?? "sent");
      },
    });
    Honeybadger.configure({ reportData: REPORT_DATA });
  });

export const setHoneybadgerUser = (user: HoneybadgerUser) => {
  Honeybadger.setContext({
    user_id: user.id,
    user_email: user.email,
    realm_url: user.realmUrl,
  });
};

export const clearHoneybadgerUser = () => {
  Honeybadger.clear();
  // clear() empties the whole context store, not just the user — put the build
  // back, or every fault reported after a sign-out loses its version again.
  setBuildContext();
};
