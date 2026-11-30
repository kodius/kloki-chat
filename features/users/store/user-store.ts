import type {
  InitialSnapshot,
  ZulipEvent,
  ZulipUser,
} from "../../../lib/zulip/types.ts";

export type User = {
  userId: number;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  isBot: boolean;
  isActive: boolean;
  /** 100 owner, 200 administrator, 300 moderator, 400 member, 600 guest. */
  role: number | null;
  timezone: string;
  dateJoined: string | null;
  profileData: Record<string, { value: string }>;
};

const toUser = (user: ZulipUser, isActive: boolean): User => ({
  userId: user.user_id,
  fullName: user.full_name,
  email: user.email,
  avatarUrl: user.avatar_url ?? null,
  isBot: user.is_bot,
  isActive: user.is_active ?? isActive,
  role: user.role ?? null,
  timezone: user.timezone ?? "",
  dateJoined: user.date_joined ?? null,
  profileData: user.profile_data ?? {},
});

/** The realm's users, active or not, and the cross-realm bots. */
export class UserStore {
  private readonly users = new Map<number, User>();

  constructor(snapshot: InitialSnapshot) {
    for (const user of snapshot.realm_users)
      this.users.set(user.user_id, toUser(user, true));
    for (const user of snapshot.realm_non_active_users) {
      this.users.set(user.user_id, toUser(user, false));
    }
    for (const user of snapshot.cross_realm_bots) {
      this.users.set(user.user_id, toUser(user, true));
    }
  }

  /** Every user known, active or not. */
  all(): Iterable<User> {
    return this.users.values();
  }

  get(userId: number): User | null {
    return this.users.get(userId) ?? null;
  }

  /** https://zulip.com/api/get-events#realm_user-add (and -update, -remove) */
  handleRealmUserEvent(event: ZulipEvent): void {
    const person = event.person as Record<string, unknown> | undefined;
    if (!person || typeof person.user_id !== "number") return;
    const userId = person.user_id;

    if (event.op === "add") {
      this.users.set(userId, toUser(person as unknown as ZulipUser, true));
      return;
    }
    if (event.op === "remove") {
      // Deactivated, not deleted: the user still shows on their messages.
      const user = this.users.get(userId);
      if (user) user.isActive = false;
      return;
    }
    if (event.op !== "update") return;
    const user = this.users.get(userId);
    if (!user) return;
    if (typeof person.full_name === "string") user.fullName = person.full_name;
    if (typeof person.new_email === "string") user.email = person.new_email;
    if ("avatar_url" in person) {
      user.avatarUrl =
        typeof person.avatar_url === "string" ? person.avatar_url : null;
    }
    if (typeof person.is_active === "boolean") user.isActive = person.is_active;
    if (typeof person.role === "number") user.role = person.role;
    if (typeof person.timezone === "string") user.timezone = person.timezone;
    const field = person.custom_profile_field as
      { id?: unknown; value?: unknown } | undefined;
    if (field && typeof field.id === "number") {
      const data = { ...user.profileData };
      if (typeof field.value === "string" && field.value !== "") {
        data[field.id] = { value: field.value };
      } else delete data[field.id];
      user.profileData = data;
    }
  }
}
