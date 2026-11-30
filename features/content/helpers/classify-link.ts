import {
  parseNarrowLink,
  type LinkContext,
  type NarrowLink,
} from "./internal-link.ts";

/** Hosts of the Kloki web app, whose links Kloki GO takes over. */
const KLOKI_WEB_HOSTS = new Set(["kloki.app", "dev.kloki.app"]);

export type LinkTarget =
  /** A view in this app. */
  | ({ kind: "narrow" } & NarrowLink)
  /**
   * A page of Kloki: handed to the system, which opens it in Kloki GO when
   * that is installed (GO claims these links) and in the browser otherwise.
   */
  | { kind: "kloki"; url: string }
  /**
   * A file uploaded to the realm. It needs the account to fetch, so the
   * server is asked for a short-lived URL that doesn't, to open as a web page.
   */
  | { kind: "upload"; realmId: number; filename: string }
  /** A web page: opened per the user's browser setting. */
  | { kind: "web"; url: string }
  /** Anything else with a scheme (`mailto:`, `tel:`): the system's business. */
  | { kind: "system"; url: string };

const originOf = (url: string): string | null => {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
};

/**
 * Where a link in a message leads. `href` is as the server wrote it, maybe
 * relative to the realm. Null if it is no URL at all.
 */
export const classifyLink = (
  href: string,
  context: LinkContext,
): LinkTarget | null => {
  let url: URL;
  try {
    url = new URL(href, `${context.realmUrl}/`);
  } catch {
    return null;
  }
  const narrowLink = parseNarrowLink(url, context);
  if (narrowLink) return { kind: "narrow", ...narrowLink };
  const upload =
    url.origin === originOf(context.realmUrl)
      ? /^\/user_uploads\/(\d+)\/(.+)$/.exec(url.pathname)
      : null;
  if (upload) {
    return { kind: "upload", realmId: Number(upload[1]), filename: upload[2] };
  }
  if (url.protocol === "https:" && KLOKI_WEB_HOSTS.has(url.hostname)) {
    return { kind: "kloki", url: url.toString() };
  }
  if (url.protocol === "https:" || url.protocol === "http:") {
    return { kind: "web", url: url.toString() };
  }
  return { kind: "system", url: url.toString() };
};
