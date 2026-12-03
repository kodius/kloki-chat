import { Redirect, useLocalSearchParams } from "expo-router";

import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { ConversationScreen } from "@/features/messages/components/conversation-screen";
import {
  narrowFromParam,
  nearFromParam,
} from "@/features/messages/helpers/narrow";

export default function DmConversation() {
  const { recipients, near } = useLocalSearchParams<{
    recipients: string;
    near?: string;
  }>();
  const store = usePerAccountStore();
  const narrow = narrowFromParam(recipients ?? "", store.selfUserId);

  if (!narrow) return <Redirect href={`/account/${store.accountId}`} />;
  return (
    <ConversationScreen narrow={narrow} nearMessageId={nearFromParam(near)} />
  );
}
