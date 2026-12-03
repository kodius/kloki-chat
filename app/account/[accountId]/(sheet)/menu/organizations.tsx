import { useLocalSearchParams } from "expo-router";

import { OrganizationsScreen } from "@/features/organizations/components/organizations-screen";

export default function Organizations() {
  const { accountId } = useLocalSearchParams<{ accountId: string }>();
  return <OrganizationsScreen currentAccountId={Number(accountId)} />;
}
