import { Redirect, useLocalSearchParams } from "expo-router";

import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { ConversationScreen } from "@/features/messages/components/conversation-screen";
import { narrowFromParam } from "@/features/messages/helpers/narrow";

export default function DmConversation() {
  const { recipients } = useLocalSearchParams<{ recipients: string }>();
  const store = usePerAccountStore();
  const narrow = narrowFromParam(recipients ?? "", store.selfUserId);

  if (!narrow) return <Redirect href={`/account/${store.accountId}`} />;
  return <ConversationScreen narrow={narrow} />;
}
