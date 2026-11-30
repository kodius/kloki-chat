import { Redirect, useLocalSearchParams } from "expo-router";

import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { MessageActionsScreen } from "@/features/message-actions/components/message-actions-screen";
import { narrowFromRouteParam } from "@/features/messages/helpers/narrow";

export default function MessageActions() {
  const params = useLocalSearchParams<{ messageId: string; narrow: string }>();
  const store = usePerAccountStore();
  const message = store.messages.findMessage(Number(params.messageId));
  const narrow = narrowFromRouteParam(params.narrow, store.selfUserId);

  // Deleted while the sheet was open, or opened without what it needs.
  if (!message || !narrow) return <Redirect href=".." />;
  return <MessageActionsScreen message={message} narrow={narrow} />;
}
