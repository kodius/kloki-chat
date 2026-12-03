import { Stack } from "expo-router";
import { CheckCheck } from "lucide-react-native";
import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, View } from "react-native";

import { ScreenFade } from "@/components/ui/screen-fade";
import { FULL_SCREEN_SCROLL } from "@/components/ui/full-screen-scroll";
import { _Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { UserAvatar } from "@/features/users/components/user-avatar";
import { useThemeColor } from "@/hooks/use-theme-color";
import { interpolate } from "@/lib/i18n/interpolate";
import { useMessages } from "@/lib/i18n/use-messages";

type State =
  | { status: "loading" }
  | { status: "failed" }
  | { status: "loaded"; userIds: number[] };

/** Who has read a message, by name. */
export const ReadReceiptsScreen = (props: { messageId: number }) => {
  const m = useMessages();
  const store = usePerAccountStore();
  const muted = useThemeColor("--muted-foreground");
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    store.actions
      .getReadReceipts(props.messageId)
      .then((userIds) => {
        if (!cancelled) setState({ status: "loaded", userIds });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "failed" });
      });
    return () => {
      cancelled = true;
    };
  }, [store, props.messageId, attempt]);

  const names =
    state.status === "loaded"
      ? state.userIds
          .map((userId) => ({
            userId,
            name: store.users.get(userId)?.fullName ?? `#${userId}`,
          }))
          .sort((a, b) => a.name.localeCompare(b.name))
      : [];

  return (
    <>
      <Stack.Screen options={{ title: m.messageActions.readReceipts }} />
      {state.status === "loading" ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={muted} />
        </View>
      ) : state.status === "failed" ? (
        <View className="flex-1 justify-center">
          <EmptyState
            variant="error"
            motif="loaderror"
            title={m.messageActions.readReceiptsFailed}
          >
            <_Button
              variant="secondary"
              onPress={() => {
                setState({ status: "loading" });
                setAttempt((count) => count + 1);
              }}
            >
              {m.common.retry}
            </_Button>
          </EmptyState>
        </View>
      ) : (
        <ScreenFade>
          <FlatList
            data={names}
            keyExtractor={(entry) => String(entry.userId)}
            contentInsetAdjustmentBehavior="automatic"
            {...FULL_SCREEN_SCROLL}
            contentContainerStyle={{ paddingBottom: 24 }}
            ListHeaderComponent={
              names.length === 0 ? null : (
                <_Text variant="caption" className="px-screen py-3">
                  {interpolate(m.messageActions.readByCount, {
                    count: names.length,
                  })}
                </_Text>
              )
            }
            ListEmptyComponent={
              <EmptyState
                size="default"
                icon={CheckCheck}
                motif="generic"
                title={m.messageActions.readByNone}
              />
            }
            renderItem={({ item }) => (
              <View className="flex-row items-center gap-3 px-screen py-2">
                <UserAvatar userId={item.userId} size={36} />
                <_Text
                  variant="subheading"
                  numberOfLines={1}
                  className="flex-1"
                >
                  {item.name}
                </_Text>
              </View>
            )}
          />
        </ScreenFade>
      )}
    </>
  );
};
