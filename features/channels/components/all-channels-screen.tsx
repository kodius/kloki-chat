import { Stack, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Alert, FlatList, Pressable, Switch, View } from "react-native";

import { FULL_SCREEN_SCROLL } from "@/components/ui/full-screen-scroll";
import { EmptyState } from "@/components/ui/empty-state";
import { Hash } from "lucide-react-native";
import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { ChannelIcon } from "@/features/channels/components/channel-icon";
import { compareChannelsByName } from "@/features/channels/store/channel-store";
import { channelNarrow, narrowPath } from "@/features/messages/helpers/narrow";
import { useThemeColor } from "@/hooks/use-theme-color";
import { interpolate } from "@/lib/i18n/interpolate";
import { useMessages } from "@/lib/i18n/use-messages";
import type { ZulipStream } from "@/lib/zulip/types";

/** Every channel the user may see, each with a switch to join or leave it. */
export const AllChannelsScreen = () => {
  const m = useMessages();
  const router = useRouter();
  const store = usePerAccountStore();

  const channels = useMemo(
    () =>
      [...store.channels.streams.values()]
        .filter((channel) => !channel.is_archived)
        .sort(compareChannelsByName),
    // The store is read through its version.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see above
    [store.version],
  );

  return (
    <>
      <Stack.Screen options={{ title: m.channels.allChannels }} />
      <FlatList
        data={channels}
        keyExtractor={(channel) => String(channel.stream_id)}
        contentInsetAdjustmentBehavior="automatic"
        {...FULL_SCREEN_SCROLL}
        contentContainerStyle={{ paddingVertical: 8 }}
        renderItem={({ item }) => (
          <ChannelRow
            channel={item}
            onPress={() =>
              router.push(
                narrowPath(store.accountId, channelNarrow(item.stream_id)),
              )
            }
          />
        )}
        ListEmptyComponent={
          <EmptyState
            icon={Hash}
            motif="generic"
            title={m.channels.noChannels}
            description={m.channels.noChannelsDescription}
          />
        }
      />
    </>
  );
};

const ChannelRow = (props: { channel: ZulipStream; onPress: () => void }) => {
  const m = useMessages();
  const store = usePerAccountStore();
  const neutral = useThemeColor("--neutral-400");
  const { channel } = props;
  const subscription = store.channels.subscriptions.get(channel.stream_id);
  const subscribed = subscription !== undefined;
  // What the switch shows between the tap and the server's event.
  const [pending, setPending] = useState<boolean | null>(null);
  if (pending !== null && pending === subscribed) setPending(null);

  const change = async (join: boolean) => {
    setPending(join);
    try {
      if (join) await store.channelsApi.subscribe(channel.name);
      else await store.channelsApi.unsubscribe(channel.name);
    } catch {
      setPending(null);
      Alert.alert(
        join ? m.channels.subscribeFailed : m.channels.unsubscribeFailed,
      );
    }
  };

  const handleChange = (join: boolean) => {
    // A private channel can't be rejoined without an invitation.
    if (!join && channel.invite_only) {
      Alert.alert(
        interpolate(m.channels.leavePrivateTitle, { name: channel.name }),
        m.channels.leavePrivateMessage,
        [
          { text: m.channels.cancel, style: "cancel" },
          {
            text: m.channels.leave,
            style: "destructive",
            onPress: () => void change(false),
          },
        ],
      );
      return;
    }
    void change(join);
  };

  return (
    <Pressable
      onPress={props.onPress}
      className="flex-row items-center gap-3 px-screen py-2 active:bg-card"
    >
      <ChannelIcon channel={channel} color={subscription?.color ?? neutral} />
      <View className="flex-1">
        <_Text variant="subheading" numberOfLines={1}>
          {channel.name}
        </_Text>
        {channel.description ? (
          <_Text variant="caption" numberOfLines={1}>
            {channel.description}
          </_Text>
        ) : null}
      </View>
      <Switch
        accessibilityLabel={m.channels.subscribed}
        value={pending ?? subscribed}
        disabled={pending !== null}
        onValueChange={handleChange}
      />
    </Pressable>
  );
};
