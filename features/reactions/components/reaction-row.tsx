import { Image } from "expo-image";
import { memo } from "react";
import { Pressable, View } from "react-native";

import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { emojiFromCode } from "@/features/autocomplete/model/emoji-results";
import {
  groupReactions,
  type ReactionGroup,
} from "@/features/reactions/model/reactions";
import { cn } from "@/lib/cn";
import type { Message } from "@/lib/zulip/types";

/**
 * The reactions under a message: each emoji with how many reacted. A tap
 * adds the user's own reaction with that emoji, or takes it back.
 */
export const ReactionRow = memo(function ReactionRow(props: {
  message: Message;
}) {
  const store = usePerAccountStore();
  const { message } = props;
  const groups = groupReactions(message.reactions, store.selfUserId);
  if (groups.length === 0) return null;

  const toggle = (group: ReactionGroup) => {
    const emoji = {
      emoji_name: group.emojiName,
      emoji_code: group.emojiCode,
      reaction_type: group.reactionType,
    };
    // The change shows when its event comes; a failure leaves things as they are.
    void (
      group.selfReacted
        ? store.actions.removeReaction(message.id, emoji)
        : store.actions.addReaction(message.id, emoji)
    ).catch(() => {});
  };

  return (
    <View className="flex-row flex-wrap gap-1.5 pt-1.5">
      {groups.map((group) => {
        const imageUrl =
          group.reactionType === "unicode_emoji"
            ? null
            : store.emoji.imageUrl(group.emojiCode);
        return (
          <Pressable
            key={`${group.reactionType}:${group.emojiCode}`}
            accessibilityRole="button"
            accessibilityLabel={`${group.emojiName} ${group.userIds.length}`}
            accessibilityState={{ selected: group.selfReacted }}
            onPress={() => toggle(group)}
            className={cn(
              "h-7 flex-row items-center gap-1 rounded-full border px-2",
              group.selfReacted
                ? "border-primary bg-primary-100"
                : "border-border bg-card",
            )}
          >
            {imageUrl ? (
              <Image
                source={{
                  uri: new URL(imageUrl, `${store.realmUrl}/`).toString(),
                  headers: store.authHeaders,
                }}
                style={{ width: 16, height: 16 }}
              />
            ) : (
              <_Text style={{ fontSize: 15, lineHeight: 20 }}>
                {emojiFromCode(group.emojiCode) ?? `:${group.emojiName}:`}
              </_Text>
            )}
            <_Text
              variant="caption"
              className={cn(
                "font-semibold",
                group.selfReacted && "text-primary-700",
              )}
            >
              {group.userIds.length}
            </_Text>
          </Pressable>
        );
      })}
    </View>
  );
});
