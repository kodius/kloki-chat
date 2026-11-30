import { useRouter } from "expo-router";
import { Check, ChevronRight } from "lucide-react-native";
import { Pressable, View } from "react-native";

import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { ChannelIcon } from "@/features/channels/components/channel-icon";
import {
  isResolvedTopic,
  topicDisplayName,
} from "@/features/channels/helpers/topic-display";
import { useTopicActions } from "@/features/channels/hooks/use-topic-actions";
import { conversationTitle } from "@/features/dms/helpers/conversation-title";
import {
  narrowPath,
  type SendableNarrow,
} from "@/features/messages/helpers/narrow";
import { useThemeColor } from "@/hooks/use-theme-color";
import { cn } from "@/lib/cn";
import { useMessages } from "@/lib/i18n/use-messages";

type Props = {
  narrow: SendableNarrow;
  /** Name the channel too: for a list that isn't one channel's. */
  showChannel: boolean;
};

/**
 * In a list across conversations: the conversation of the messages below,
 * leading to it.
 */
export const RecipientRow = ({ narrow, showChannel }: Props) => {
  const m = useMessages();
  const router = useRouter();
  const store = usePerAccountStore();
  const color = useThemeColor("--muted-foreground");
  const { topicActions } = useTopicActions();
  const neutral = useThemeColor("--neutral-400");

  const channel =
    narrow.kind === "topic"
      ? store.channels.streams.get(narrow.channelId)
      : null;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(narrowPath(store.accountId, narrow))}
      onLongPress={
        narrow.kind === "topic"
          ? () => topicActions(narrow.channelId, narrow.topic)
          : undefined
      }
      className="mx-screen mt-4 flex-row items-center gap-2 rounded-lg bg-card px-3 py-1.5 active:opacity-60"
    >
      {narrow.kind === "dm" ? (
        <_Text variant="strong" numberOfLines={1} className="flex-1">
          {conversationTitle(store, narrow, m.dms.you)}
        </_Text>
      ) : (
        <>
          {showChannel ? (
            <View className="max-w-[45%] flex-row items-center gap-1.5">
              <ChannelIcon
                channel={channel ?? null}
                color={
                  store.channels.subscriptions.get(narrow.channelId)?.color ??
                  neutral
                }
                size={20}
              />
              <_Text variant="strong" numberOfLines={1} className="shrink">
                {channel?.name ?? m.channels.unknownChannel}
              </_Text>
              <ChevronRight size={14} color={color} />
            </View>
          ) : null}
          {isResolvedTopic(narrow.topic) ? (
            <Check size={16} color={color} />
          ) : null}
          <_Text
            variant={showChannel ? "body" : "strong"}
            numberOfLines={1}
            className={cn("flex-1", narrow.topic === "" && "italic")}
          >
            {topicDisplayName(narrow.topic, store.emptyTopicDisplayName)}
          </_Text>
        </>
      )}
      <ChevronRight size={16} color={color} />
    </Pressable>
  );
};
