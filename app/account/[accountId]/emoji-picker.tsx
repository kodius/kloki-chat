import { useLocalSearchParams } from "expo-router";

import { EmojiPickerScreen } from "@/features/message-actions/components/emoji-picker-screen";

export default function EmojiPicker() {
  const { messageId } = useLocalSearchParams<{ messageId: string }>();
  return <EmojiPickerScreen messageId={Number(messageId)} />;
}
