import type { Message } from "../../../lib/zulip/types.ts";

/**
 * A DM conversation: everyone in it, the self user included, sorted.
 *
 * Narrows are compared by `key`, never by identity.
 */
export type DmNarrow = {
  kind: "dm";
  allRecipientIds: number[];
  key: string;
};

export type Narrow = DmNarrow;

export const dmNarrow = (
  userIds: Iterable<number>,
  selfUserId: number,
): DmNarrow => {
  const allRecipientIds = [...new Set([...userIds, selfUserId])].sort(
    (a, b) => a - b,
  );
  return {
    kind: "dm",
    allRecipientIds,
    key: `dm:${allRecipientIds.join(",")}`,
  };
};

/** The other participants; empty for a DM with oneself. */
export const otherRecipientIds = (
  narrow: DmNarrow,
  selfUserId: number,
): number[] => narrow.allRecipientIds.filter((id) => id !== selfUserId);

/** The DM conversation a message is in; null for a channel message. */
export const dmNarrowOfMessage = (
  message: Pick<Message, "type" | "display_recipient">,
  selfUserId: number,
): DmNarrow | null => {
  if (
    message.type !== "private" ||
    typeof message.display_recipient === "string"
  ) {
    return null;
  }
  return dmNarrow(
    message.display_recipient.map((user) => user.id),
    selfUserId,
  );
};

export const narrowContainsMessage = (
  narrow: Narrow,
  message: Pick<Message, "type" | "display_recipient">,
  selfUserId: number,
): boolean => dmNarrowOfMessage(message, selfUserId)?.key === narrow.key;

/** https://zulip.com/api/construct-narrow */
export const apiNarrow = (narrow: Narrow) => [
  { operator: "dm", operand: narrow.allRecipientIds },
];

/** For a route parameter: the recipients, comma-separated. */
export const narrowToParam = (narrow: DmNarrow): string =>
  narrow.allRecipientIds.join(",");

export const narrowFromParam = (
  param: string,
  selfUserId: number,
): DmNarrow | null => {
  const ids = param.split(",").map(Number);
  if (ids.length === 0 || ids.some((id) => !Number.isInteger(id) || id <= 0)) {
    return null;
  }
  return dmNarrow(ids, selfUserId);
};
