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
};

/** Where a message is written. Sending clears it; the message shows at once. */
export const ComposeBox = (props: Props) => {
  const m = useMessages();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState("");
  const foreground = useThemeColor("--foreground");
  const muted = useThemeColor("--muted-foreground");

  const content = text.trim();

  const handleSend = () => {
    if (!content) return;
    props.onSend(content);
    setText("");
  };

  return (
    <View
      className="flex-row items-end gap-2 border-t border-border bg-background px-screen pt-2"
      style={{ paddingBottom: Math.max(insets.bottom, 8) }}
    >
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={props.placeholder}
        placeholderTextColor={muted}
        multiline
        className="max-h-32 min-h-11 flex-1 rounded-3xl bg-card px-4 py-2.5 text-base"
        style={{ fontFamily: FONT_FAMILY, color: foreground }}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={m.conversation.send}
        disabled={!content}
        onPress={handleSend}
        className={cn(
          "size-11 items-center justify-center rounded-full bg-primary",
          !content && "opacity-40",
        )}
      >
        <SendHorizontal size={20} color="#fff" />
      </Pressable>
    </View>
  );
};
