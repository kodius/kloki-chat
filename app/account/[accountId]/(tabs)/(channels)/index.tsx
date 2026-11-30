import { Stack } from "expo-router";

import { SubscriptionListScreen } from "@/features/channels/components/subscription-list-screen";
import { useMessages } from "@/lib/i18n/use-messages";

export default function ChannelsTab() {
  const m = useMessages();
  return (
    <>
      <Stack.Screen options={{ title: m.channels.title }} />
      <SubscriptionListScreen />
    </>
  );
}
