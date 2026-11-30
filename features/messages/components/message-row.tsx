import { memo } from "react";
import { Pressable, View } from "react-native";

import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { formatTime } from "@/features/messages/helpers/format-time";
import {
  MessageContent,
  type ContentContext,
} from "@/features/content/components/message-content";
import { parsedContent } from "@/features/content/model/content-cache";
import type { ListItem } from "@/features/messages/helpers/list-items";
import { UserAvatar } from "@/features/users/components/user-avatar";
import { cn } from "@/lib/cn";
import type { Message } from "@/lib/zulip/types";
import { useLocale } from "@/lib/i18n/use-locale";
import { useMessages } from "@/lib/i18n/use-messages";

const AVATAR_SIZE = 36;
const GUTTER = 12;

type Props = {
  item: Extract<ListItem, { kind: "message" | "outbox" }>;
  onRetry: (localId: string) => void;
  onLongPress?: (message: Message) => void;
  contentContext: ContentContext;
};

/**
 * One message. The first of a run shows the sender's avatar, name and time;
 * the rest line up under the text.
 */
export const MessageRow = memo(function MessageRow(props: Props) {
  const m = useMessages();
  const { locale } = useLocale();
  const store = usePerAccountStore();
  const { item } = props;

  const senderId =
    item.kind === "message" ? item.message.sender_id : store.selfUserId;
  const senderName =
    item.kind === "message"
      ? (store.users.get(senderId)?.fullName ?? item.message.sender_full_name)
      : store.selfFullName;
  const timeMs =
    item.kind === "message"
      ? item.message.timestamp * 1000
      : item.outbox.createdAt;
  const state = item.kind === "outbox" ? item.outbox.state : null;
  const edited =
    item.kind === "message" && item.message.last_edit_timestamp !== undefined;

  const body = (
    <View
      className={cn("flex-row px-screen", item.showSender ? "pt-3" : "pt-0.5")}
      style={{ gap: GUTTER }}
    >
      <View style={{ width: AVATAR_SIZE }}>
        {item.showSender ? (
          <UserAvatar
            userId={senderId}
            size={AVATAR_SIZE}
            fallbackName={senderName}
          />
        ) : null}
      </View>
      <View className="flex-1">
        {item.showSender ? (
          <View className="flex-row items-baseline gap-2">
            <_Text variant="strong" numberOfLines={1} className="shrink">
              {senderName}
            </_Text>
            <_Text variant="caption">{formatTime(timeMs, locale)}</_Text>
            {edited ? (
              <_Text variant="caption">· {m.compose.edited}</_Text>
            ) : null}
          </View>
        ) : null}
        {item.kind === "message" ? (
          <MessageContent
            nodes={parsedContent(item.message.id, item.message.content)}
            context={props.contentContext}
          />
        ) : (
          <_Text
            variant="body"
            className={cn(state === "sending" && "opacity-60")}
          >
            {item.outbox.content}
          </_Text>
        )}
        {state === "sending" ? (
          <_Text variant="caption">{m.conversation.sending}</_Text>
        ) : null}
        {state === "failed" ? (
          <_Text variant="destructive">{m.conversation.failed}</_Text>
        ) : null}
      </View>
    </View>
  );

  if (item.kind === "outbox" && state === "failed") {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => props.onRetry(item.outbox.localId)}
      >
        {body}
      </Pressable>
    );
  }
  if (item.kind === "message" && props.onLongPress) {
    const { message } = item;
    return (
      <Pressable
        delayLongPress={350}
        onLongPress={() => props.onLongPress?.(message)}
      >
        {body}
      </Pressable>
    );
  }
  return body;
});
