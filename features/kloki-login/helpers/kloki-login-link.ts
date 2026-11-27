/**
 * A link that signs in to a Kloki chat realm, like
 * `kloki-chat://kloki-login?realm=https://slug.chat.kloki.app&token=…`.
 *
 * Kloki GO opens one, and so does Kloki's web sign-in, which this app starts;
 * that one also carries the Kloki session, sealed with the app's one-time pad
 * (see `open-kloki-session.ts`). The token is the 60-second JWT Kloki issues
 * for one realm and one person. See docs/kloki-login.md.
 */
export type KlokiLoginLink = {
  /** Scheme and host only, lowercase. */
  realm: string;
  token: string;
  sealedSession: string | null;
};

/**
 * Hosts a link may sign in to. A link to any other server is refused before
 * any request, so a token can never be sent to a server that isn't Kloki's.
 */
const ALLOWED_REALM_HOST_SUFFIXES = [".chat.kloki.app", ".chat.dev.kloki.app"];

/**
 * `konvo` is the scheme of the app this one replaced; Kloki GO and Kloki's web
 * sign-in still send it (docs/kloki-login.md, "Scheme").
 */
const KLOKI_LOGIN_SCHEMES = ["kloki-chat:", "konvo:"];

const KLOKI_LOGIN_HOST = "kloki-login";

/** `realm` as `https://host`, if it is a Kloki realm; else null. */
export const allowedRealm = (realm: string): string | null => {
  let url: URL;
  try {
    url = new URL(realm);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) {
    return null;
  }
  const host = url.hostname.toLowerCase();
  const allowed = ALLOWED_REALM_HOST_SUFFIXES.some((suffix) => {
    if (host.length <= suffix.length || !host.endsWith(suffix)) return false;
    return !host.slice(0, host.length - suffix.length).includes(".");
  });
  return allowed ? `https://${host}` : null;
};

/** A sign-in from its parts, as the link's query carries them. */
export const klokiLoginLink = (parts: {
  realm: string | null | undefined;
  token: string | null | undefined;
  session?: string | null;
}): KlokiLoginLink | null => {
  const realm = parts.realm ? allowedRealm(parts.realm) : null;
  if (!realm || !parts.token) return null;
  return { realm, token: parts.token, sealedSession: parts.session || null };
};

/** Null if `url` isn't a sign-in link to an allowed realm, with a token. */
export const parseKlokiLoginUrl = (url: string): KlokiLoginLink | null => {
  // Not `new URL`: for a non-special scheme, engines disagree on what the
  // host of `konvo://kloki-login?…` is.
  const match = /^([a-z][a-z0-9+.-]*:)\/\/([^/?#]*)\/?(?:\?([^#]*))?/i.exec(
    url,
  );
  if (!match) return null;
  const [, scheme, host, query] = match;
  if (!KLOKI_LOGIN_SCHEMES.includes(scheme.toLowerCase())) return null;
  if (host.toLowerCase() !== KLOKI_LOGIN_HOST) return null;
  const params = new URLSearchParams(query ?? "");
  return klokiLoginLink({
    realm: params.get("realm"),
    token: params.get("token"),
    session: params.get("session"),
  });
};

/**
 * The token's `email` claim, if it can be read.
 *
 * The signature isn't checked; that's the server's job. This only picks among
 * accounts already signed in here.
 */
export const klokiLoginEmail = (token: string): string | null => {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const bytes = Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
    const claims: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (typeof claims !== "object" || claims === null) return null;
    const email = (claims as Record<string, unknown>).email;
    return typeof email === "string" ? email : null;
  } catch {
    return null;
  }
};
