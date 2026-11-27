import { createContext, useContext } from "react";

import type { PerAccountStore } from "@/features/account-store/store/per-account-store";
import { useWatch } from "@/lib/store/use-watch";

export const PerAccountStoreContext = createContext<PerAccountStore | null>(
  null,
);

/**
 * The store of the account this screen belongs to, re-rendering when it
 * changes. Only for screens under `app/account/[accountId]/`, whose layout
 * provides it once the first snapshot is in.
 */
export const usePerAccountStore = (): PerAccountStore => {
  const store = useContext(PerAccountStoreContext);
  if (!store) {
    throw new Error("usePerAccountStore used outside an account's screens");
  }
  return useWatch(store);
};
