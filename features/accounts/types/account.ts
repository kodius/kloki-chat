/**
 * One sign-in: a person on a realm.
 *
 * The API key is not here. It lives in the device's secure storage, under the
 * account's id (`helpers/account-storage.ts`).
 */
export type Account = {
  /** Local to this install; never reused. */
  id: number;
  /** Scheme and host, like `https://kodius.chat.kloki.app`. */
  realmUrl: string;
  realmName: string;
  realmIcon: string;
  userId: number;
  email: string;
  zulipVersion: string;
  zulipFeatureLevel: number;
};
