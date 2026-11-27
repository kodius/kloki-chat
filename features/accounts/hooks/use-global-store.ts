import { globalStore } from "@/features/accounts/store/global-store";
import { useWatch } from "@/lib/store/use-watch";

/** The app-wide store, re-rendering when accounts or the session change. */
export const useGlobalStore = () => useWatch(globalStore);
