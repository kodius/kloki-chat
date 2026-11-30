import { CheckCheck } from "lucide-react-native";
import { useState } from "react";
import { Alert, View } from "react-native";

import { _Button } from "@/components/ui/button";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import {
  isConversation,
  type Narrow,
} from "@/features/messages/helpers/narrow";
import { useMessages } from "@/lib/i18n/use-messages";

/**
 * At the end of a list with unread messages: marks all of the narrow's as
 * read. A view across conversations asks first, as it may clear a lot.
 */
export const MarkAsReadButton = (props: { narrow: Narrow }) => {
  const m = useMessages();
  const store = usePerAccountStore();
  const [busy, setBusy] = useState(false);
  const { narrow } = props;

  if (store.unreads.countIn(narrow) === 0 && !busy) return null;

  const mark = async () => {
    setBusy(true);
    try {
      await store.messages.markNarrowAsRead(narrow);
      if (narrow.kind === "combined") {
        store.unreads.handleAllMessagesReadSuccess();
      }
    } catch {
      Alert.alert(m.markAsRead.failed);
    } finally {
      setBusy(false);
    }
  };

  const handlePress = () => {
    if (isConversation(narrow)) {
      void mark();
      return;
    }
    Alert.alert(m.markAsRead.confirmTitle, m.markAsRead.confirmMessage, [
      { text: m.channels.cancel, style: "cancel" },
      { text: m.markAsRead.confirm, onPress: () => void mark() },
    ]);
  };

  return (
    <View className="items-center px-screen pt-4">
      <_Button
        variant="secondary"
        icon={<CheckCheck />}
        loading={busy}
        loadingLabel={m.markAsRead.inProgress}
        onPress={handlePress}
      >
        {m.markAsRead.action}
      </_Button>
    </View>
  );
};
