import { globalStore } from "@/features/accounts/store/global-store";
import type { Account } from "@/features/accounts/types/account";
import { postKlokiJwtLogin } from "@/features/kloki-login/api/post-kloki-jwt-login";
import {
  klokiLoginEmail,
  type KlokiLoginLink,
} from "@/features/kloki-login/helpers/kloki-login-link";
import { generateOtp } from "@/features/kloki-login/helpers/otp";
import {
  decodeApiKey,
  parseWebAuthUrl,
} from "@/features/kloki-login/helpers/web-auth-payload";
import { createZulipApi } from "@/lib/zulip/api-client";
import { getServerSettings } from "@/lib/zulip/routes/server-settings";

/**
 * The account already here for the link's realm and person, if any.
 *
 * The person is the token's `email`, read without checking the signature; it
 * only picks among accounts already signed in. Without it, an only account on
 * the realm is taken.
 */
const existingAccount = (link: KlokiLoginLink): Account | null => {
  const onRealm = globalStore.accounts.filter(
    (account) => account.realmUrl === link.realm,
  );
  const email = klokiLoginEmail(link.token)?.toLowerCase();
  if (!email) return onRealm.length === 1 ? onRealm[0] : null;
  return (
    onRealm.find((account) => account.email.toLowerCase() === email) ?? null
  );
};

/**
 * Signs in to the link's realm, or goes to the account already there.
 *
 * No browser: the token is posted to the realm with a fresh one-time pad, and
 * the API key comes back in the redirect, encrypted with it. Throws when any
 * step fails (an expired token, the server unreachable, an answer that
 * doesn't add up).
 */
export const signInWithLink = async (
  link: KlokiLoginLink,
): Promise<Account> => {
  const existing = existingAccount(link);
  if (existing) return existing;

  const settings = await getServerSettings(
    createZulipApi({ realmUrl: link.realm }),
  );
  if (new URL(settings.realm_url).origin !== link.realm) {
    throw new Error("The server says it is a different realm");
  }

  const otp = generateOtp();
  const location = await postKlokiJwtLogin({
    realmUrl: link.realm,
    token: link.token,
    mobileFlowOtp: otp,
  });
  const payload = parseWebAuthUrl(location);
  if (!payload || payload.realm !== link.realm) {
    throw new Error("The sign-in redirect is not for this realm");
  }
  const apiKey = decodeApiKey(payload.otpEncryptedApiKey, otp);
  if (!apiKey) throw new Error("The API key could not be decoded");

  return globalStore.insertAccount({
    realmUrl: link.realm,
    realmName: settings.realm_name,
    realmIcon: settings.realm_icon,
    userId: payload.userId,
    email: payload.email,
    zulipVersion: settings.zulip_version,
    zulipFeatureLevel: settings.zulip_feature_level,
    apiKey,
  });
};
