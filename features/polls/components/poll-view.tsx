import { Plus } from "lucide-react-native";
import { useState } from "react";
import { Pressable, TextInput, View } from "react-native";

import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import {
  newOptionSubmessage,
  voteSubmessage,
  type Poll,
} from "@/features/polls/model/poll";
import { useThemeColor } from "@/hooks/use-theme-color";
import { cn } from "@/lib/cn";
import { FONT_FAMILY } from "@/lib/fonts";
import { useMessages } from "@/lib/i18n/use-messages";

/**
 * A poll: its question, each option with who voted for it, and a field to
 * add an option. A tap on an option's count casts the user's vote or takes
 * it back; the count changes when the server says so.
 */
export const PollView = (props: { messageId: number; poll: Poll }) => {
  const m = useMessages();
  const store = usePerAccountStore();
  const foreground = useThemeColor("--foreground");
  const muted = useThemeColor("--muted-foreground");
  const [newOption, setNewOption] = useState("");
  const { poll, messageId } = props;

  const send = (content: string) =>
    void store.actions.sendSubmessage(messageId, content).catch(() => {});

  const addOption = () => {
    const text = newOption.trim();
    if (!text) return;
    send(newOptionSubmessage(poll, store.selfUserId, text));
    setNewOption("");
  };

  return (
    <View className="gap-2 py-1">
      <_Text variant="heading">{poll.question || m.polls.noQuestion}</_Text>
      {poll.options.length === 0 ? (
        <_Text variant="muted">{m.polls.noOptions}</_Text>
      ) : null}
      {poll.options.map((option) => {
        const voted = option.voterIds.includes(store.selfUserId);
        const names = option.voterIds
          .map((userId) => store.users.get(userId)?.fullName)
          .filter(Boolean)
          .join(", ");
        return (
          <View key={option.key} className="flex-row items-start gap-3">
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: voted }}
              accessibilityLabel={`${option.text}: ${option.voterIds.length}`}
              hitSlop={6}
              onPress={() => send(voteSubmessage(option.key, !voted))}
              className={cn(
                "h-8 min-w-11 items-center justify-center rounded-lg border px-2",
                voted
                  ? "border-primary bg-primary-100"
                  : "border-border bg-card",
              )}
            >
              <_Text
                variant="strong"
                className={cn(voted && "text-primary-700")}
              >
                {option.voterIds.length}
              </_Text>
            </Pressable>
            <View className="flex-1 pt-1">
              <_Text variant="body">{option.text}</_Text>
              {names ? <_Text variant="caption">{names}</_Text> : null}
            </View>
          </View>
        );
      })}
      <View className="flex-row items-center gap-2">
        <TextInput
          value={newOption}
          onChangeText={setNewOption}
          onSubmitEditing={addOption}
          placeholder={m.polls.newOption}
          placeholderTextColor={muted}
          returnKeyType="done"
          className="h-10 flex-1 rounded-xl bg-card px-3 text-base"
          style={{ fontFamily: FONT_FAMILY, color: foreground }}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={m.polls.addOption}
          disabled={newOption.trim() === ""}
          onPress={addOption}
          className={cn(
            "size-10 items-center justify-center rounded-xl bg-card",
            newOption.trim() === "" && "opacity-40",
          )}
        >
          <Plus size={20} color={foreground} />
        </Pressable>
      </View>
    </View>
  );
};
