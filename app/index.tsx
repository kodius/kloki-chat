import { Redirect } from "expo-router";
import { useEffect } from "react";

import { useGlobalStore } from "@/features/accounts/hooks/use-global-store";

export default function Index() {
  const store = useGlobalStore();
  const account = store.accounts.at(0);

  // The root layout loads the accounts before anything draws. In development
  // a Fast Refresh of the store's module leaves a new, empty store behind it,
  // which would send a signed-in user to the sign-in screen: wait for it.
  useEffect(() => {
    if (!store.loaded) void store.load();
  }, [store]);
  if (!store.loaded) return null;

  return <Redirect href={account ? `/account/${account.id}` : "/sign-in"} />;
}
