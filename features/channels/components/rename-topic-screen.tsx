import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { Alert, TextInput, View } from "react-native";

import { _Button } from "@/components/ui/button";
import { _Text } from "@/components/ui/text";
import { useTopicActions } from "@/features/channels/hooks/use-topic-actions";
import { useThemeColor } from "@/hooks/use-theme-color";
import { FONT_FAMILY } from "@/lib/fonts";
import { useMessages } from "@/lib/i18n/use-messages";

/** https://zulip.com/api/send-message#parameter-topic */
const MAX_TOPIC_LENGTH = 60;

/** A topic's new name. All its messages move to it. */
export const RenameTopicScreen = (props: {
  channelId: number;
  topic: string;
}) => {
  const m = useMessages();
  const router = useRouter();
  const { rename } = useTopicActions();
  const foreground = useThemeColor("--foreground");
  const muted = useThemeColor("--muted-foreground");
  const [name, setName] = useState(props.topic);
  const [saving, setSaving] = useState(false);

  const trimmed = name.trim();
  const save = async () => {
    setSaving(true);
    try {
      await rename(props.channelId, props.topic, trimmed);
      router.back();
    } catch {
      Alert.alert(m.messageActions.failed);
      setSaving(false);
    }
  };

  return (
    <View className="flex-1 gap-4 bg-background px-screen pt-4">
      <Stack.Screen options={{ title: m.topicActions.rename }} />
      <_Text variant="muted">{m.topicActions.renameHint}</_Text>
      <TextInput
        value={name}
        onChangeText={setName}
        autoFocus
        maxLength={MAX_TOPIC_LENGTH}
        placeholder={m.conversation.topicPlaceholder}
        placeholderTextColor={muted}
        returnKeyType="done"
        onSubmitEditing={() => void save()}
        className="h-12 rounded-xl bg-card px-4 text-base"
        style={{ fontFamily: FONT_FAMILY, color: foreground }}
      />
      <_Button
        loading={saving}
        disabled={trimmed === "" || trimmed === props.topic}
        onPress={() => void save()}
      >
        {m.topicActions.save}
      </_Button>
    </View>
  );
};
