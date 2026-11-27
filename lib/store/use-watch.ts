import { useSyncExternalStore } from "react";

import type { Notifier } from "./notifier.ts";

/**
 * Re-renders the component whenever `store` notifies, and hands the store
 * back to read from:
 *
 *     const store = useWatch(usePerAccountStore());
 *     return <Text>{store.realmName}</Text>;
 *
 * Read what you need straight off the store during render; don't copy it into
 * state.
 */
export const useWatch = <T extends Notifier>(store: T): T => {
  useSyncExternalStore(store.subscribe, () => store.version);
  return store;
};
