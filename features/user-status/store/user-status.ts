import type { ZulipEvent } from "../../../lib/zulip/types.ts";

/** What a user says they are up to: a line of text, an emoji, or both. */
export type UserStatus = {
  text: string;
  emoji: {
    name: string;
    code: string;
    reactionType: "unicode_emoji" | "realm_emoji" | "zulip_extra_emoji";
  } | null;
};

type RawStatus = {
  status_text?: unknown;
  emoji_name?: unknown;
  emoji_code?: unknown;
  reaction_type?: unknown;
};

const EMPTY: UserStatus = { text: "", emoji: null };

/** `current` with what `raw` says changed; an empty value clears. */
const merge = (current: UserStatus, raw: RawStatus): UserStatus => {
  const text =
    typeof raw.status_text === "string" ? raw.status_text : current.text;
  let emoji = current.emoji;
  if (typeof raw.emoji_name === "string") {
    emoji =
      raw.emoji_name === ""
        ? null
        : {
            name: raw.emoji_name,
            code: typeof raw.emoji_code === "string" ? raw.emoji_code : "",
            reactionType:
              raw.reaction_type === "realm_emoji" ||
              raw.reaction_type === "zulip_extra_emoji"
                ? raw.reaction_type
                : "unicode_emoji",
          };
  }
  return { text, emoji };
};

/** The statuses users have set, from the snapshot and `user_status` events. */
export class UserStatusStore {
  private readonly statuses = new Map<number, UserStatus>();

  constructor(initial: Record<string, RawStatus> | undefined) {
    for (const [userId, raw] of Object.entries(initial ?? {})) {
      this.set(Number(userId), merge(EMPTY, raw));
    }
  }

  /** Null when the user has set neither a text nor an emoji. */
  get(userId: number): UserStatus | null {
    return this.statuses.get(userId) ?? null;
  }

  /** https://zulip.com/api/get-events#user_status */
  handleUserStatusEvent(event: ZulipEvent): void {
    if (typeof event.user_id !== "number") return;
    this.set(
      event.user_id,
      merge(this.statuses.get(event.user_id) ?? EMPTY, event as RawStatus),
    );
  }

  private set(userId: number, status: UserStatus): void {
    if (status.text === "" && status.emoji === null)
      this.statuses.delete(userId);
    else this.statuses.set(userId, status);
  }
}
