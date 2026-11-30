import { Redirect, useLocalSearchParams } from "expo-router";

import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { ConversationScreen } from "@/features/messages/components/conversation-screen";
import { channelNarrow, topicNarrow } from "@/features/messages/helpers/narrow";

/** A channel's messages; with `?topic=`, one topic's (its name may be empty). */
export default function ChannelConversation() {
  const { channelId, topic } = useLocalSearchParams<{
    channelId: string;
    topic?: string;
  }>();
  const store = usePerAccountStore();
  const id = Number(channelId);

  if (!Number.isInteger(id)) {
    return <Redirect href={`/account/${store.accountId}`} />;
  }
  return (
    <ConversationScreen
      narrow={topic === undefined ? channelNarrow(id) : topicNarrow(id, topic)}
    />
  );
}
