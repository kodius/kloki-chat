import { Redirect, useLocalSearchParams } from "expo-router";

import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { TopicListScreen } from "@/features/channels/components/topic-list-screen";

export default function ChannelTopics() {
  const { channelId } = useLocalSearchParams<{ channelId: string }>();
  const store = usePerAccountStore();
  const id = Number(channelId);

  if (!Number.isInteger(id)) {
    return <Redirect href={`/account/${store.accountId}`} />;
  }
  return <TopicListScreen channelId={id} />;
}
