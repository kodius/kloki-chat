import { Image } from "expo-image";
import { AtSign, Hash, Users } from "lucide-react-native";
import { FlatList, Pressable, View } from "react-native";

import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import type { Suggestion } from "@/features/compose/hooks/use-autocomplete";
import { UserAvatar } from "@/features/users/components/user-avatar";
import { useThemeColor } from "@/hooks/use-theme-color";

const LEAD_SIZE = 28;
const SYMBOLS = { group: Users, wildcard: AtSign, channel: Hash };

/**
 * What the text being typed could be completed to, in a list above the
 * compose box. It doesn't take the keyboard away: a tap picks, and typing
 * goes on.
 */
export const SuggestionList = (props: {
  suggestions: Suggestion[];
  onPick: (suggestion: Suggestion) => void;
}) => {
  const store = usePerAccountStore();
  const muted = useThemeColor("--muted-foreground");

  if (props.suggestions.length === 0) return null;
  return (
    <FlatList
      data={props.suggestions}
      keyExtractor={(suggestion) => suggestion.key}
      keyboardShouldPersistTaps="always"
      className="max-h-56 border-t border-border bg-background"
      renderItem={({ item }) => {
        const Symbol =
          item.lead.kind === "symbol" ? SYMBOLS[item.lead.symbol] : null;
        return (
          <Pressable
            accessibilityRole="button"
            onPress={() => props.onPick(item)}
            className="min-h-11 flex-row items-center gap-3 px-screen py-1.5 active:bg-card"
          >
            <View
              className="items-center justify-center"
              style={{ width: LEAD_SIZE, height: LEAD_SIZE }}
            >
              {item.lead.kind === "user" ? (
                <UserAvatar userId={item.lead.userId} size={LEAD_SIZE} />
              ) : item.lead.kind === "emoji" ? (
                <_Text style={{ fontSize: 22, lineHeight: LEAD_SIZE }}>
                  {item.lead.emoji}
                </_Text>
              ) : item.lead.kind === "image" ? (
                <Image
                  source={{
                    uri: new URL(
                      item.lead.url,
                      `${store.realmUrl}/`,
                    ).toString(),
                    headers: store.authHeaders,
                  }}
                  style={{ width: 22, height: 22 }}
                />
              ) : Symbol ? (
                <Symbol size={18} color={muted} />
              ) : null}
            </View>
            <_Text variant="body" numberOfLines={1} className="shrink">
              {item.title}
            </_Text>
            {item.subtitle ? (
              <_Text variant="caption" numberOfLines={1} className="flex-1">
                {item.subtitle}
              </_Text>
            ) : null}
          </Pressable>
        );
      }}
    />
  );
};
