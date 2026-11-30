import { useLocalSearchParams } from "expo-router";

import { RenameTopicScreen } from "@/features/channels/components/rename-topic-screen";

export default function RenameTopic() {
  const { channelId, topic } = useLocalSearchParams<{
    channelId: string;
    topic: string;
  }>();
  return (
    <RenameTopicScreen channelId={Number(channelId)} topic={topic ?? ""} />
  );
}
