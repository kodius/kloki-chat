import { ConversationScreen } from "@/features/messages/components/conversation-screen";
import { STARRED_NARROW } from "@/features/messages/helpers/narrow";

export default function Starred() {
  return <ConversationScreen narrow={STARRED_NARROW} />;
}
