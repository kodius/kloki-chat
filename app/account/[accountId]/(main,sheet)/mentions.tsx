import { ConversationScreen } from "@/features/messages/components/conversation-screen";
import { MENTIONS_NARROW } from "@/features/messages/helpers/narrow";

export default function Mentions() {
  return <ConversationScreen narrow={MENTIONS_NARROW} />;
}
