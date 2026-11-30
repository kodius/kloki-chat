import { Stack, useRouter } from "expo-router";
import { FlatList, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { _Button } from "@/components/ui/button";
import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { useRecovering } from "@/features/account-store/hooks/use-recovering";
import { useGlobalStore } from "@/features/accounts/hooks/use-global-store";
import { interpolate } from "@/lib/i18n/interpolate";
import { useMessages } from "@/lib/i18n/use-messages";

/**
 * For looking into the connection: whether the event queue is alive, and the
 * events as they arrive.
 */
export const AccountHomePlaceholder = () => {
  const m = useMessages();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const store = usePerAccountStore();
  const recovering = useRecovering();
  const globalStore = useGlobalStore();

  const handleSignOut = async () => {
    await globalStore.removeAccount(store.accountId);
    router.replace("/");
  };

  return (
    <View
      className="flex-1 bg-background px-screen"
      style={{ paddingTop: 16, paddingBottom: insets.bottom + 16 }}
    >
      <Stack.Screen options={{ title: m.menu.debug }} />
      <_Text variant="display">{store.realmName}</_Text>
      <_Text variant="muted" className="mt-1">
        {interpolate(m.account.signedInAs, { name: store.selfFullName })}
      </_Text>

      <View className="mt-4 flex-row items-center gap-2">
        <View
          className={
            recovering
              ? "size-2.5 rounded-full bg-amber"
              : "size-2.5 rounded-full bg-success"
          }
        />
        <_Text variant="label">
          {recovering ? m.account.reconnecting : m.account.connected}
        </_Text>
        <_Text variant="caption" className="ml-auto">
          {interpolate(m.account.lastEvent, { id: store.lastEventId })}
        </_Text>
      </View>

      <_Text variant="caption" className="mt-2">
        {globalStore.klokiSession
          ? m.account.klokiSessionKept
          : m.account.noKlokiSession}
      </_Text>

      <_Text variant="eyebrow" className="mt-8">
        {m.account.events}
      </_Text>
      <FlatList
        className="mt-2 flex-1"
        data={store.eventLog}
        keyExtractor={(entry) => String(entry.id)}
        ListEmptyComponent={<_Text variant="muted">{m.account.noEvents}</_Text>}
        renderItem={({ item }) => (
          <View className="flex-row items-center gap-3 border-b border-border py-2">
            <_Text variant="caption" className="w-10">
              {item.id}
            </_Text>
            <_Text variant="strong" className="flex-1">
              {item.op ? `${item.type} · ${item.op}` : item.type}
            </_Text>
            <_Text variant="caption">
              {new Date(item.receivedAt).toLocaleTimeString()}
            </_Text>
          </View>
        )}
      />

      <_Button variant="secondary" onPress={handleSignOut}>
        {m.account.signOut}
      </_Button>
    </View>
  );
};
