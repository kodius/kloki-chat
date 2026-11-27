import type { PerAccountStore } from "@/features/account-store/store/per-account-store";
import {
  otherRecipientIds,
  type DmNarrow,
} from "@/features/messages/helpers/narrow";

/** The others' names, or the self user's own for a DM with oneself. */
export const conversationTitle = (
  store: PerAccountStore,
  narrow: DmNarrow,
  youLabel: string,
): string => {
  const others = otherRecipientIds(narrow, store.selfUserId);
  if (others.length === 0) return `${store.selfFullName} (${youLabel})`;
  return others
    .map((userId) => store.users.get(userId)?.fullName ?? `#${userId}`)
    .join(", ");
};
