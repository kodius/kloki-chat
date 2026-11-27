import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";

import { globalStore } from "@/features/accounts/store/global-store";
import type { KlokiLoginLink } from "@/features/kloki-login/helpers/kloki-login-link";
import { openKlokiSession } from "@/features/kloki-login/helpers/open-kloki-session";
import { generateOtp, sha256 } from "@/features/kloki-login/helpers/otp";
import { KLOKI_WEB_HOST } from "@/lib/env";

/** The pad sent to Kloki's web sign-in, to open the session it sends back. */
let pendingOtp: string | null = null;

/**
 * Signs in through Kloki in the browser, to the chat of the company active in
 * Kloki.
 *
 * Kloki signs the person in if needed, then sends the browser back to the app
 * with a sign-in link (`konvo://kloki-login?…`) that also carries the Kloki
 * session, sealed with the pad made here. The link arrives like any other;
 * `finishWebSignIn` is its half of this.
 */
export const beginWebSignIn = async (): Promise<void> => {
  pendingOtp = generateOtp();
  const url = `${KLOKI_WEB_HOST}/app/auth/chat?kloki_chat_otp=${pendingOtp}`;
  await WebBrowser.openBrowserAsync(url);
};

/**
 * For a link that came back from the web sign-in started here: closes the
 * browser and keeps the Kloki session. A session in a link the app didn't ask
 * for is ignored.
 */
export const finishWebSignIn = async (link: KlokiLoginLink): Promise<void> => {
  const otp = pendingOtp;
  if (!link.sealedSession || !otp) return;
  pendingOtp = null;
  // Android closes the tab by itself when the link brings the app forward.
  if (Platform.OS === "ios") WebBrowser.dismissBrowser();

  const session = await openKlokiSession(link.sealedSession, otp, sha256);
  // Signing in to the chat doesn't need the session, so a bad one isn't fatal.
  if (session) await globalStore.setKlokiSession(session);
};
