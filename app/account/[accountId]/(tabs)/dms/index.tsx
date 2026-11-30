import { Stack } from "expo-router";

import { DmListScreen } from "@/features/dms/components/dm-list-screen";
import { useMessages } from "@/lib/i18n/use-messages";

export default function DmsTab() {
  const m = useMessages();
  return (
    <>
      <Stack.Screen options={{ title: m.dms.title }} />
      <DmListScreen />
    </>
  );
}
