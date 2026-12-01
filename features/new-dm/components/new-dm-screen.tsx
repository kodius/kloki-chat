import { Stack, useRouter } from "expo-router";
import { Check } from "lucide-react-native";
import { useMemo, useState } from "react";
import { FlatList, Pressable, View } from "react-native";

import { FULL_SCREEN_SCROLL } from "@/components/ui/full-screen-scroll";
import { _Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import {
  matchName,
  normalizeForMatch,
  QUALITY_RANK,
} from "@/features/autocomplete/model/match";
import { dmNarrow, narrowPath } from "@/features/messages/helpers/narrow";
import { PresenceDot } from "@/features/presence/components/presence-dot";
import { UserAvatar } from "@/features/users/components/user-avatar";
import { useThemeColor } from "@/hooks/use-theme-color";
import { cn } from "@/lib/cn";
import { useMessages } from "@/lib/i18n/use-messages";

/**
 * Picks who to write to: one person, or several for a group conversation.
 * Searched from the native search bar; picking doesn't send anything, it
 * opens the conversation.
 */
export const NewDmScreen = () => {
  const m = useMessages();
  const router = useRouter();
  const store = usePerAccountStore();
  const primary = useThemeColor("--primary-foreground");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<number[]>([]);

  const users = useMemo(() => {
    const normalized = normalizeForMatch(query.trim());
    return [...store.users.all()]
      .filter((user) => user.isActive && !user.isBot)
      .map((user) => ({
        user,
        name: normalizeForMatch(user.fullName),
      }))
      .map((entry) => ({
        ...entry,
        quality: matchName(normalized, entry.name),
      }))
      .filter((entry) => entry.quality !== null)
      .sort(
        (a, b) =>
          QUALITY_RANK[a.quality ?? "wordPrefixes"] -
            QUALITY_RANK[b.quality ?? "wordPrefixes"] ||
          (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
      )
      .map((entry) => entry.user);
  }, [query, store]);

  const toggle = (userId: number) =>
    setPicked((current) =>
      current.includes(userId)
        ? current.filter((id) => id !== userId)
        : [...current, userId],
    );

  const open = () =>
    router.replace(
      narrowPath(store.accountId, dmNarrow(picked, store.selfUserId)),
    );

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen
        options={{
          title: m.newDm.title,
          headerSearchBarOptions: {
            placeholder: m.newDm.search,
            hideWhenScrolling: false,
            onChangeText: (event) => setQuery(event.nativeEvent.text),
          },
        }}
      />
      {picked.length > 0 ? (
        // Above the list, not below it: on iOS the search bar takes the
        // bottom of a modal, and hides the header while it is in use.
        <View className="flex-row items-center gap-3 border-b border-border px-screen pb-2 pt-3">
          <_Text variant="body" numberOfLines={2} className="flex-1">
            {picked
              .map((userId) => store.users.get(userId)?.fullName ?? "")
              .join(", ")}
          </_Text>
          <_Button size="sm" onPress={open}>
            {m.newDm.open}
          </_Button>
        </View>
      ) : null}
      <FlatList
        data={users}
        keyExtractor={(user) => String(user.userId)}
        contentInsetAdjustmentBehavior="automatic"
        {...FULL_SCREEN_SCROLL}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 24 }}
        ListEmptyComponent={
          <EmptyState
            size="default"
            variant="no-results"
            motif="filters"
            title={m.newDm.noOne}
            description={m.newDm.noOneDescription}
          />
        }
        renderItem={({ item }) => {
          const selected = picked.includes(item.userId);
          return (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected }}
              onPress={() => toggle(item.userId)}
              className="flex-row items-center gap-3 px-screen py-2 active:bg-card"
            >
              <View>
                <UserAvatar userId={item.userId} size={40} />
                <PresenceDot userId={item.userId} />
              </View>
              <_Text variant="subheading" numberOfLines={1} className="flex-1">
                {item.fullName}
                {item.userId === store.selfUserId ? ` (${m.dms.you})` : ""}
              </_Text>
              <View
                className={cn(
                  "size-6 items-center justify-center rounded-full border",
                  selected ? "border-primary bg-primary" : "border-border",
                )}
              >
                {selected ? <Check size={14} color={primary} /> : null}
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
};
