import { Image } from "expo-image";
import { Stack, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, FlatList, Pressable, View } from "react-native";

import { FULL_SCREEN_SCROLL } from "@/components/ui/full-screen-scroll";
import { EmptyState } from "@/components/ui/empty-state";
import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import {
  emojiResults,
  type EmojiCandidate,
} from "@/features/autocomplete/model/emoji-results";
import { useMessages } from "@/lib/i18n/use-messages";
import { useWatch } from "@/lib/store/use-watch";

const COLUMNS = 7;

/**
 * Every emoji, to react to a message with: a grid, searched by name from
 * the native search bar in the header.
 */
export const EmojiPickerScreen = (props: { messageId: number }) => {
  const m = useMessages();
  const router = useRouter();
  const store = usePerAccountStore();
  const emoji = useWatch(store.emoji);
  const [query, setQuery] = useState("");

  useEffect(() => store.emoji.ensureLoaded(), [store]);

  const results = emojiResults(query, emoji.candidates(), 400);

  const pick = (candidate: EmojiCandidate) => {
    router.back();
    store.actions
      .addReaction(props.messageId, {
        emoji_name: candidate.name,
        emoji_code: candidate.code,
        reaction_type:
          candidate.kind === "unicode"
            ? "unicode_emoji"
            : candidate.reactionType,
      })
      .catch(() => Alert.alert(m.messageActions.failed));
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: m.messageActions.pickEmoji,
          headerSearchBarOptions: {
            placeholder: m.messageActions.searchEmoji,
            hideWhenScrolling: false,
            autoCapitalize: "none",
            onChangeText: (event) => setQuery(event.nativeEvent.text),
          },
        }}
      />
      <FlatList
        data={results}
        key={COLUMNS}
        numColumns={COLUMNS}
        keyExtractor={(candidate) => `${candidate.kind}:${candidate.code}`}
        contentInsetAdjustmentBehavior="automatic"
        {...FULL_SCREEN_SCROLL}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 8,
          paddingBottom: 24,
        }}
        ListEmptyComponent={
          <EmptyState
            size="default"
            variant="no-results"
            motif="filters"
            title={m.messageActions.noEmoji}
            description={m.messageActions.noEmojiDescription}
          />
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={item.name}
            onPress={() => pick(item)}
            className="aspect-square items-center justify-center active:opacity-50"
            style={{ width: `${100 / COLUMNS}%` }}
          >
            {item.kind === "unicode" ? (
              <_Text style={{ fontSize: 28, lineHeight: 36 }}>
                {item.emoji}
              </_Text>
            ) : (
              <View>
                <Image
                  source={{
                    uri: new URL(item.url, `${store.realmUrl}/`).toString(),
                    headers: store.authHeaders,
                  }}
                  style={{ width: 28, height: 28 }}
                />
              </View>
            )}
          </Pressable>
        )}
      />
    </>
  );
};
