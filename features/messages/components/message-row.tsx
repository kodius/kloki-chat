import { useRouter } from "expo-router";
import { Star } from "lucide-react-native";
import { memo } from "react";
import { Pressable, View } from "react-native";

import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { formatTime } from "@/features/messages/helpers/format-time";
import {
  MessageContent,
  type ContentContext,
} from "@/features/content/components/message-content";
import { MediaLongPress } from "@/features/content/components/media";
import { parsedContent } from "@/features/content/model/content-cache";
import type { ListItem } from "@/features/messages/helpers/list-items";
import { PollView } from "@/features/polls/components/poll-view";
import { pollFromSubmessages } from "@/features/polls/model/poll";
import { ReactionRow } from "@/features/reactions/components/reaction-row";
import { UserAvatar } from "@/features/users/components/user-avatar";
import { useThemeColor } from "@/hooks/use-theme-color";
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
  const starColor = useThemeColor("--amber");
  const store = usePerAccountStore();
  const router = useRouter();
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
  const poll =
    item.kind === "message"
      ? pollFromSubmessages(item.message.submessages, item.message.sender_id)
      : null;
  const starred =
    item.kind === "message" && item.message.flags.includes("starred");
  const edited =
    item.kind === "message" && item.message.last_edit_timestamp !== undefined;

  const body = (
    <View
      className={cn("flex-row px-screen", item.showSender ? "pt-3" : "pt-0.5")}
      style={{ gap: GUTTER }}
    >
      <View style={{ width: AVATAR_SIZE }}>
        {item.showSender ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={senderName}
            onPress={() =>
              router.push(`/account/${store.accountId}/user/${senderId}`)
            }
          >
            <UserAvatar
              userId={senderId}
              size={AVATAR_SIZE}
              fallbackName={senderName}
            />
          </Pressable>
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
        {starred ? (
          // Beside the message whether or not it shows its sender.
          <View className="absolute -right-1 top-0.5">
            <Star
              size={14}
              color={starColor}
              fill={starColor}
              accessibilityLabel={m.messageActions.starred}
            />
          </View>
        ) : null}
        {item.kind === "message" && poll ? (
          <PollView messageId={item.message.id} poll={poll} />
        ) : item.kind === "message" ? (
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
        {item.kind === "message" ? (
          <ReactionRow message={item.message} />
        ) : null}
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
      <MediaLongPress value={() => props.onLongPress?.(message)}>
        <Pressable
          delayLongPress={350}
          onLongPress={() => props.onLongPress?.(message)}
        >
          {body}
        </Pressable>
      </MediaLongPress>
    );
  }
  return body;
});
