import { Stack, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, TextInput, View } from "react-native";

import { FULL_SCREEN_SCROLL } from "@/components/ui/full-screen-scroll";
import { _Button } from "@/components/ui/button";
import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import {
  emojiFromCode,
  emojiResults,
} from "@/features/autocomplete/model/emoji-results";
import type { UserStatus } from "@/features/user-status/store/user-status";
import { useThemeColor } from "@/hooks/use-theme-color";
import { cn } from "@/lib/cn";
import { FONT_FAMILY } from "@/lib/fonts";
import { useMessages } from "@/lib/i18n/use-messages";
import { useWatch } from "@/lib/store/use-watch";

/** https://zulip.com/api/update-status#parameter-status_text */
const MAX_STATUS_LENGTH = 60;

type Emoji = NonNullable<UserStatus["emoji"]>;
const unicode = (name: string, code: string): Emoji => ({
  name,
  code,
  reactionType: "unicode_emoji",
});

/**
 * The user's own status: a line of text and an emoji, picked from a few
 * common ones or written, and a way to clear it.
 */
export const SetStatusScreen = () => {
  const m = useMessages();
  const router = useRouter();
  const store = usePerAccountStore();
  const emojiStore = useWatch(store.emoji);
  const foreground = useThemeColor("--foreground");
  const muted = useThemeColor("--muted-foreground");
  const current = store.userStatus.get(store.selfUserId);

  const [text, setText] = useState(current?.text ?? "");
  const [emoji, setEmoji] = useState<Emoji | null>(current?.emoji ?? null);
  const [emojiQuery, setEmojiQuery] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => store.emoji.ensureLoaded(), [store]);

  const suggestions: { text: string; emoji: Emoji }[] = [
    { text: m.status.busy, emoji: unicode("working_on_it", "1f6e0") },
    { text: m.status.meeting, emoji: unicode("calendar", "1f4c5") },
    { text: m.status.commuting, emoji: unicode("bus", "1f68c") },
    { text: m.status.sick, emoji: unicode("hurt", "1f915") },
    { text: m.status.vacation, emoji: unicode("palm_tree", "1f334") },
    { text: m.status.remote, emoji: unicode("house", "1f3e0") },
    { text: m.status.office, emoji: unicode("office", "1f3e2") },
  ];

  const save = async (status: { text: string; emoji: Emoji | null }) => {
    setSaving(true);
    try {
      await store.actions.setStatus(status);
      router.back();
    } catch {
      Alert.alert(m.messageActions.failed);
      setSaving(false);
    }
  };

  const found =
    emojiQuery.trim() === ""
      ? []
      : emojiResults(emojiQuery, emojiStore.candidates(), 24).filter(
          (candidate) => candidate.kind === "unicode",
        );

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentInsetAdjustmentBehavior="automatic"
      {...FULL_SCREEN_SCROLL}
      contentContainerStyle={{
        flexGrow: 1,
        padding: 16,
        gap: 16,
        paddingBottom: 40,
      }}
    >
      <Stack.Screen options={{ title: m.status.title }} />

      <View className="flex-row items-center gap-2">
        <View className="size-12 items-center justify-center rounded-xl bg-card">
          <_Text style={{ fontSize: 24, lineHeight: 30 }}>
            {emoji ? (emojiFromCode(emoji.code) ?? "🙂") : "💬"}
          </_Text>
        </View>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={m.status.placeholder}
          placeholderTextColor={muted}
          maxLength={MAX_STATUS_LENGTH}
          className="h-12 flex-1 rounded-xl bg-card px-4 text-base"
          style={{ fontFamily: FONT_FAMILY, color: foreground }}
        />
      </View>

      <View className="gap-2">
        <TextInput
          value={emojiQuery}
          onChangeText={setEmojiQuery}
          placeholder={m.messageActions.searchEmoji}
          placeholderTextColor={muted}
          autoCapitalize="none"
          className="h-10 rounded-xl bg-card px-4 text-base"
          style={{ fontFamily: FONT_FAMILY, color: foreground }}
        />
        {found.length > 0 ? (
          <View className="flex-row flex-wrap">
            {found.map((candidate) =>
              candidate.kind === "unicode" ? (
                <Pressable
                  key={candidate.code}
                  accessibilityRole="button"
                  accessibilityLabel={candidate.name}
                  onPress={() => {
                    setEmoji(unicode(candidate.name, candidate.code));
                    setEmojiQuery("");
                  }}
                  className="size-11 items-center justify-center active:opacity-50"
                >
                  <_Text style={{ fontSize: 26, lineHeight: 32 }}>
                    {candidate.emoji}
                  </_Text>
                </Pressable>
              ) : null,
            )}
          </View>
        ) : null}
      </View>

      <View className="overflow-hidden rounded-xl bg-card">
        {suggestions.map((suggestion) => {
          const selected =
            text === suggestion.text && emoji?.code === suggestion.emoji.code;
          return (
            <Pressable
              key={suggestion.emoji.code}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => {
                setText(suggestion.text);
                setEmoji(suggestion.emoji);
              }}
              className={cn(
                "min-h-11 flex-row items-center gap-3 px-4 py-2 active:opacity-60",
                selected && "bg-primary-100",
              )}
            >
              <_Text style={{ fontSize: 20, lineHeight: 26 }}>
                {emojiFromCode(suggestion.emoji.code)}
              </_Text>
              <_Text variant="body">{suggestion.text}</_Text>
            </Pressable>
          );
        })}
      </View>

      <_Button
        loading={saving}
        disabled={text.trim() === "" && emoji === null}
        onPress={() => void save({ text: text.trim(), emoji })}
      >
        {m.status.save}
      </_Button>
      {current ? (
        <_Button
          variant="secondary"
          disabled={saving}
          onPress={() => void save({ text: "", emoji: null })}
        >
          {m.status.clear}
        </_Button>
      ) : null}
    </ScrollView>
  );
};
