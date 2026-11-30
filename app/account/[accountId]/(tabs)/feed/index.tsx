import { ConversationScreen } from "@/features/messages/components/conversation-screen";
import { COMBINED_NARROW } from "@/features/messages/helpers/narrow";

export default function FeedTab() {
  return <ConversationScreen narrow={COMBINED_NARROW} />;
}
