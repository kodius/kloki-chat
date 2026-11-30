import { isConversation, type Narrow } from "../../messages/helpers/narrow.ts";

/**
 * A choice between every message list, only those of one conversation
 * (a topic, a DM), and none.
 */
export type ViewsSetting = "always" | "conversations" | "never";

export const VIEWS_SETTINGS: readonly ViewsSetting[] = [
  "always",
  "conversations",
  "never",
];

/** Where a link to a web page opens: inside the app, or in the browser app. */
export type BrowserSetting = "inApp" | "external";

export const BROWSER_SETTINGS: readonly BrowserSetting[] = [
  "inApp",
  "external",
];

/** Light, dark, or whatever the device is set to. */
export type ThemeSetting = "system" | "light" | "dark";

export const THEME_SETTINGS: readonly ThemeSetting[] = [
  "system",
  "light",
  "dark",
];

export type Settings = {
  theme: ThemeSetting;
  /** Which lists open at the first unread message, not at the newest. */
  visitFirstUnread: ViewsSetting;
  /** Which lists mark messages as read as they scroll into view. */
  markReadOnScroll: ViewsSetting;
  browser: BrowserSetting;
};

export const DEFAULT_SETTINGS: Settings = {
  theme: "system",
  visitFirstUnread: "conversations",
  markReadOnScroll: "conversations",
  browser: "inApp",
};

export const appliesToNarrow = (
  setting: ViewsSetting,
  narrow: Narrow,
): boolean =>
  setting === "always" ||
  (setting === "conversations" && isConversation(narrow));

/** What was stored, with anything missing or unknown at its default. */
export const parseSettings = (stored: string | null): Settings => {
  let raw: Partial<Record<keyof Settings, unknown>> = {};
  try {
    const parsed: unknown = stored ? JSON.parse(stored) : null;
    if (typeof parsed === "object" && parsed !== null) raw = parsed;
  } catch {
    // Unreadable: the defaults.
  }
  const pick = <K extends keyof Settings>(
    key: K,
    allowed: readonly Settings[K][],
  ): Settings[K] =>
    allowed.includes(raw[key] as Settings[K])
      ? (raw[key] as Settings[K])
      : DEFAULT_SETTINGS[key];
  return {
    theme: pick("theme", THEME_SETTINGS),
    visitFirstUnread: pick("visitFirstUnread", VIEWS_SETTINGS),
    markReadOnScroll: pick("markReadOnScroll", VIEWS_SETTINGS),
    browser: pick("browser", BROWSER_SETTINGS),
  };
};
