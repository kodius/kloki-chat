import { Stack } from "expo-router";

import { InboxScreen } from "@/features/inbox/components/inbox-screen";
import { useMessages } from "@/lib/i18n/use-messages";

export default function InboxTab() {
  const m = useMessages();
  return (
    <>
      <Stack.Screen options={{ title: m.inbox.title }} />
      <InboxScreen />
    </>
  );
}
