import { useRouter } from "expo-router";
import { Hash, ListPlus } from "lucide-react-native";
import { useMemo } from "react";
import { Pressable, SectionList } from "react-native";

import { FULL_SCREEN_SCROLL } from "@/components/ui/full-screen-scroll";
import { _Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { ChannelIcon } from "@/features/channels/components/channel-icon";
import { useTopicActions } from "@/features/channels/hooks/use-topic-actions";
import { groupSubscriptions } from "@/features/channels/helpers/sort-subscriptions";
import { channelNarrow, narrowPath } from "@/features/messages/helpers/narrow";
import { HeaderAction } from "@/features/navigation/components/header-action";
import {
  MutedUnreadDot,
  UnreadBadge,
} from "@/features/unreads/components/unread-badge";
import { cn } from "@/lib/cn";
import { useMessages } from "@/lib/i18n/use-messages";
import type { Subscription } from "@/lib/zulip/types";

/** The channels the user is in: pinned first, each with its unread count. */
export const SubscriptionListScreen = () => {
  const m = useMessages();
  const router = useRouter();
  const store = usePerAccountStore();
  const { channelActions } = useTopicActions();

  const sections = useMemo(() => {
    const { pinned, other } = groupSubscriptions(
      store.channels.subscriptions.values(),
    );
    return [
      { title: m.channels.pinned, data: pinned },
      { title: m.channels.other, data: other },
    ].filter((section) => section.data.length > 0);
    // The store is read through its version.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see above
  }, [store.version, m]);

  const openAll = () => router.push(`/account/${store.accountId}/all-channels`);

  return (
    <>
      <HeaderAction
        label={m.channels.allChannels}
        sf="plus"
        icon={ListPlus}
        onPress={openAll}
      />
      <SectionList
        sections={sections}
        keyExtractor={(item) => String(item.stream_id)}
        contentInsetAdjustmentBehavior="automatic"
        {...FULL_SCREEN_SCROLL}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingBottom: 24 }}
        renderSectionHeader={({ section }) =>
          sections.length > 1 ? (
            <_Text variant="eyebrow" className="px-screen pb-1 pt-4">
              {section.title}
            </_Text>
          ) : null
        }
        renderItem={({ item }) => (
          <SubscriptionRow
            subscription={item}
            onLongPress={() => channelActions(item.stream_id)}
            onPress={() =>
              router.push(
                narrowPath(store.accountId, channelNarrow(item.stream_id)),
              )
            }
          />
        )}
        ListEmptyComponent={
          <EmptyState
            variant="first-use"
            icon={Hash}
            motif="generic"
            title={m.channels.empty}
            description={m.channels.emptyDescription}
          >
            <_Button variant="secondary" onPress={openAll}>
              {m.channels.browse}
            </_Button>
          </EmptyState>
        }
      />
    </>
  );
};

const SubscriptionRow = (props: {
  subscription: Subscription;
  onPress: () => void;
  onLongPress: () => void;
}) => {
  const store = usePerAccountStore();
  const { subscription } = props;
  const count = store.unreads.countInChannel(subscription.stream_id);
  const mutedOnly =
    count === 0 &&
    store.unreads.countInChannelNarrow(subscription.stream_id) > 0;

  return (
    <Pressable
      onPress={props.onPress}
      onLongPress={props.onLongPress}
      className="flex-row items-center gap-3 px-screen py-2.5 active:bg-card"
    >
      <ChannelIcon channel={subscription} color={subscription.color} />
      <_Text
        variant="subheading"
        numberOfLines={1}
        className={cn("flex-1", subscription.is_muted && "opacity-50")}
      >
        {subscription.name}
      </_Text>
      {mutedOnly ? <MutedUnreadDot /> : <UnreadBadge count={count} />}
    </Pressable>
  );
};
