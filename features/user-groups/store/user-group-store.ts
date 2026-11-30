import type {
  InitialSnapshot,
  UserGroup,
  ZulipEvent,
} from "../../../lib/zulip/types.ts";

/** The realm's user groups: teams people made, and the server's own role groups. */
export class UserGroupStore {
  private readonly groups = new Map<number, UserGroup>();

  constructor(snapshot: Pick<InitialSnapshot, "realm_user_groups">) {
    for (const group of snapshot.realm_user_groups ?? []) {
      this.groups.set(group.id, group);
    }
  }

  get(groupId: number): UserGroup | null {
    return this.groups.get(groupId) ?? null;
  }

  all(): Iterable<UserGroup> {
    return this.groups.values();
  }

  /** Whether the user is a direct member; subgroups are not looked into. */
  isMember(groupId: number, userId: number): boolean {
    return this.groups.get(groupId)?.members.includes(userId) ?? false;
  }

  /** https://zulip.com/api/get-events#user_group-add (and the other ops) */
  handleUserGroupEvent(event: ZulipEvent): void {
    const groupId = event.group_id as number;
    const group = this.groups.get(groupId);
    switch (event.op) {
      case "add": {
        const added = event.group as UserGroup | undefined;
        if (added) this.groups.set(added.id, added);
        break;
      }
      case "remove":
        this.groups.delete(groupId);
        break;
      case "update": {
        if (!group) break;
        const data = (event.data ?? {}) as Partial<UserGroup>;
        this.groups.set(groupId, {
          ...group,
          ...(typeof data.name === "string" ? { name: data.name } : {}),
          ...(typeof data.deactivated === "boolean"
            ? { deactivated: data.deactivated }
            : {}),
        });
        break;
      }
      case "add_members":
      case "remove_members": {
        if (!group) break;
        const ids = new Set((event.user_ids ?? []) as number[]);
        this.groups.set(groupId, {
          ...group,
          members:
            event.op === "add_members"
              ? [...new Set([...group.members, ...ids])]
              : group.members.filter((id) => !ids.has(id)),
        });
        break;
      }
    }
  }
}
