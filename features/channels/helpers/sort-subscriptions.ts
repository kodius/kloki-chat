import type { Subscription } from "../../../lib/zulip/types.ts";
import { compareChannelsByName } from "../store/channel-store.ts";

/** By name, the muted ones after the rest. */
const compare = (a: Subscription, b: Subscription): number =>
  a.is_muted === b.is_muted ? compareChannelsByName(a, b) : a.is_muted ? 1 : -1;

/** The subscriptions as the Channels tab lists them: pinned, then the rest. */
export const groupSubscriptions = (
  subscriptions: Iterable<Subscription>,
): { pinned: Subscription[]; other: Subscription[] } => {
  const pinned: Subscription[] = [];
  const other: Subscription[] = [];
  for (const subscription of subscriptions) {
    if (subscription.is_archived) continue;
    (subscription.pin_to_top ? pinned : other).push(subscription);
  }
  return { pinned: pinned.sort(compare), other: other.sort(compare) };
};
