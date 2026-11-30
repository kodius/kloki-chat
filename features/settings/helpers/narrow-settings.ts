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

export type Settings = {
  /** Which lists open at the first unread message, not at the newest. */
  visitFirstUnread: ViewsSetting;
  /** Which lists mark messages as read as they scroll into view. */
  markReadOnScroll: ViewsSetting;
};

export const DEFAULT_SETTINGS: Settings = {
  visitFirstUnread: "conversations",
  markReadOnScroll: "conversations",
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
  const pick = (key: keyof Settings): ViewsSetting =>
    VIEWS_SETTINGS.includes(raw[key] as ViewsSetting)
      ? (raw[key] as ViewsSetting)
      : DEFAULT_SETTINGS[key];
  return {
    visitFirstUnread: pick("visitFirstUnread"),
    markReadOnScroll: pick("markReadOnScroll"),
  };
};
