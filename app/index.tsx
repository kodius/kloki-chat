import { Redirect } from "expo-router";

import { useGlobalStore } from "@/features/accounts/hooks/use-global-store";

export default function Index() {
  const { accounts } = useGlobalStore();
  const account = accounts.at(0);

  return <Redirect href={account ? `/account/${account.id}` : "/sign-in"} />;
}
