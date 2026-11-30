import type { CustomProfileField } from "../../../lib/zulip/types.ts";

/** The server's numbers for the kinds of custom profile field. */
const FIELD_TYPE = {
  shortText: 1,
  longText: 2,
  choice: 3,
  date: 4,
  link: 5,
  user: 6,
  externalAccount: 7,
  pronouns: 8,
} as const;

/** One line of a profile: a field the realm defined, and this user's value. */
export type ProfileFieldValue = {
  id: number;
  label: string;
  value:
    | { kind: "text"; text: string }
    | { kind: "link"; text: string; url: string }
    | { kind: "users"; userIds: number[] };
};

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

const EXTERNAL_ACCOUNT_URLS: Record<string, string> = {
  github: "https://github.com/%(username)s",
  twitter: "https://twitter.com/%(username)s",
};

/**
 * A user's custom profile fields as shown, in the realm's order. Fields the
 * user left empty are left out, and so is a value that makes no sense for
 * its field.
 */
export const profileFieldValues = (
  fields: readonly CustomProfileField[],
  data: Record<string, { value: string }> | undefined,
): ProfileFieldValue[] => {
  const values: ProfileFieldValue[] = [];
  for (const field of [...fields].sort((a, b) => a.order - b.order)) {
    const raw = data?.[field.id]?.value;
    if (raw === undefined || raw === "") continue;
    const push = (value: ProfileFieldValue["value"]) =>
      values.push({ id: field.id, label: field.name, value });

    switch (field.type) {
      case FIELD_TYPE.choice: {
        // The value is the key of one of the options the field defines.
        const options = parseJson(field.field_data ?? "") as Record<
          string,
          { text?: unknown }
        > | null;
        const text = options?.[raw]?.text;
        if (typeof text === "string") push({ kind: "text", text });
        break;
      }
      case FIELD_TYPE.link:
        push({ kind: "link", text: raw, url: raw });
        break;
      case FIELD_TYPE.user: {
        const ids = parseJson(raw);
        if (Array.isArray(ids) && ids.every((id) => typeof id === "number")) {
          if (ids.length > 0) push({ kind: "users", userIds: ids as number[] });
        }
        break;
      }
      case FIELD_TYPE.externalAccount: {
        const config = parseJson(field.field_data ?? "") as {
          subtype?: unknown;
          url_pattern?: unknown;
        } | null;
        const pattern =
          typeof config?.url_pattern === "string" && config.url_pattern
            ? config.url_pattern
            : EXTERNAL_ACCOUNT_URLS[String(config?.subtype)];
        if (pattern) {
          push({
            kind: "link",
            text: raw,
            url: pattern.replace("%(username)s", encodeURIComponent(raw)),
          });
        } else push({ kind: "text", text: raw });
        break;
      }
      default:
        push({ kind: "text", text: raw });
    }
  }
  return values;
};

/** The wall-clock time in a time zone, or null if the zone isn't known here. */
export const localTime = (
  timezone: string,
  locale: string,
  now: Date = new Date(),
): string | null => {
  if (!timezone) return null;
  try {
    return now.toLocaleTimeString(locale, {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return null;
  }
};
