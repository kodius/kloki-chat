import { SendHorizontal } from "lucide-react-native";
import { useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useThemeColor } from "@/hooks/use-theme-color";
import { cn } from "@/lib/cn";
import { FONT_FAMILY } from "@/lib/fonts";
import { useMessages } from "@/lib/i18n/use-messages";

type Props = {
  placeholder: string;
  onSend: (content: string) => void;
  /** Where the message goes is still to be said: a channel's topic. */
  topic?: {
    value: string;
    onChange: (topic: string) => void;
    /** Shown while empty: "Topic", or the name of the topic without one. */
    placeholder: string;
    required: boolean;
  };
};

/** https://zulip.com/api/send-message#parameter-topic */
const MAX_TOPIC_LENGTH = 60;

/** Where a message is written. Sending clears it; the message shows at once. */
export const ComposeBox = (props: Props) => {
  const m = useMessages();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState("");
  const foreground = useThemeColor("--foreground");
  const muted = useThemeColor("--muted-foreground");

  const content = text.trim();
  const { topic } = props;
  const canSend =
    content !== "" && !(topic?.required && topic.value.trim() === "");

  const handleSend = () => {
    if (!canSend) return;
    props.onSend(content);
    setText("");
  };

  return (
    <View
      className="flex-row items-end gap-2 border-t border-border bg-background px-screen pt-2"
      style={{ paddingBottom: Math.max(insets.bottom, 8) }}
    >
      <View className="flex-1 gap-2">
        {topic ? (
          <TextInput
            value={topic.value}
            onChangeText={topic.onChange}
            placeholder={topic.placeholder}
            placeholderTextColor={muted}
            maxLength={MAX_TOPIC_LENGTH}
            returnKeyType="next"
            className="h-10 rounded-3xl bg-card px-4 text-base font-semibold"
            style={{ fontFamily: FONT_FAMILY, color: foreground }}
          />
        ) : null}
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={props.placeholder}
          placeholderTextColor={muted}
          multiline
          className="max-h-32 min-h-11 rounded-3xl bg-card px-4 py-2.5 text-base"
          style={{ fontFamily: FONT_FAMILY, color: foreground }}
        />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={m.conversation.send}
        disabled={!canSend}
        onPress={handleSend}
        className={cn(
          "size-11 items-center justify-center rounded-full bg-primary",
          !canSend && "opacity-40",
        )}
      >
        <SendHorizontal size={20} color="#fff" />
      </Pressable>
    </View>
  );
};
