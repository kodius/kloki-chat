import { useLocalSearchParams } from "expo-router";

import { ReadReceiptsScreen } from "@/features/message-actions/components/read-receipts-screen";

export default function ReadReceipts() {
  const { messageId } = useLocalSearchParams<{ messageId: string }>();
  return <ReadReceiptsScreen messageId={Number(messageId)} />;
}
