import { allowedRealm } from "../../kloki-login/helpers/kloki-login-link.ts";

/**
 * The address of the organization a guest typed: its short name alone
 * (`kodius`), its host, or its whole URL. Only a Kloki chat realm will do;
 * null for anything else, so a password is never sent to another server.
 *
 * `hostSuffix` is what a bare name gets: `.chat.kloki.app`, or the dev one.
 */
export const guestRealmUrl = (
  typed: string,
  hostSuffix: string,
): string | null => {
  const value = typed.trim().toLowerCase();
  if (value === "") return null;
  if (/^[a-z0-9-]+$/.test(value)) {
    return allowedRealm(`https://${value}${hostSuffix}`);
  }
  return allowedRealm(value.includes("://") ? value : `https://${value}`);
};
