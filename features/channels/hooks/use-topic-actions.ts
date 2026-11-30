import { useRouter } from "expo-router";
import { Alert } from "react-native";

import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import {
  isResolvedTopic,
  topicDisplayName,
  unresolvedTopicName,
} from "@/features/channels/helpers/topic-display";
import { channelNarrow, topicNarrow } from "@/features/messages/helpers/narrow";
import { useMessages } from "@/lib/i18n/use-messages";
import { chooseOption } from "@/lib/native/choose-option";
import { TOPIC_VISIBILITY } from "@/lib/zulip/types";

const RESOLVED_PREFIX = "✔ ";

/**
 * What can be done with a topic or a channel, offered the platform's way
 * (an action sheet) on a long press of its row.
 */
export const useTopicActions = () => {
  const m = useMessages();
  const router = useRouter();
  const store = usePerAccountStore();

  const failed = () => Alert.alert(m.messageActions.failed);

  /** Renaming needs a message of the topic to name it by: its newest. */
  const rename = async (channelId: number, topic: string, to: string) => {
    const messageId = await store.actions.newestMessageId(
      topicNarrow(channelId, topic),
    );
    if (messageId === null) throw new Error("empty topic");
    await store.actions.renameTopic(messageId, to);
  };

  const topicActions = (channelId: number, topic: string) => {
    const narrow = topicNarrow(channelId, topic);
    const muted = !store.channels.isTopicVisibleInChannel(channelId, topic);
    const resolved = isResolvedTopic(topic);
    const options: { label: string; value: () => Promise<unknown> | void }[] =
      [];

    if (store.unreads.countInNarrow(narrow.key) > 0) {
      options.push({
        label: m.topicActions.markRead,
        value: () => store.messages.markNarrowAsRead(narrow),
      });
    }
    options.push({
      label: muted ? m.topicActions.unmute : m.topicActions.mute,
      value: () =>
        store.actions.setTopicVisibility(
          channelId,
          topic,
          muted ? TOPIC_VISIBILITY.none : TOPIC_VISIBILITY.muted,
        ),
    });
    // The topic without a name can't be marked or given another this way.
    if (topic !== "") {
      options.push({
        label: resolved ? m.topicActions.unresolve : m.topicActions.resolve,
        value: () =>
          rename(
            channelId,
            topic,
            resolved ? unresolvedTopicName(topic) : RESOLVED_PREFIX + topic,
          ),
      });
      options.push({
        label: m.topicActions.rename,
        value: () =>
          router.push({
            pathname: "/account/[accountId]/rename-topic",
            params: { accountId: store.accountId, channelId, topic },
          }),
      });
    }

    chooseOption({
      title: topicDisplayName(topic, store.emptyTopicDisplayName),
      options,
      cancelLabel: m.channels.cancel,
      onChoose: (run) => void Promise.resolve(run()).catch(failed),
    });
  };

  const channelActions = (channelId: number) => {
    const subscription = store.channels.subscriptions.get(channelId);
    if (!subscription) return;
    const narrow = channelNarrow(channelId);
    const options: { label: string; value: () => Promise<unknown> | void }[] =
      [];
    if (store.unreads.countInChannelNarrow(channelId) > 0) {
      options.push({
        label: m.topicActions.markChannelRead,
        value: () => store.messages.markNarrowAsRead(narrow),
      });
    }
    options.push({
      label: subscription.is_muted
        ? m.topicActions.unmuteChannel
        : m.topicActions.muteChannel,
      value: () =>
        store.actions.setChannelMuted(channelId, !subscription.is_muted),
    });
    options.push({
      label: m.channels.topics,
      value: () =>
        router.push(`/account/${store.accountId}/channel/${channelId}/topics`),
    });
    chooseOption({
      title: subscription.name,
      options,
      cancelLabel: m.channels.cancel,
      onChoose: (run) => void Promise.resolve(run()).catch(failed),
    });
  };

  return { topicActions, channelActions, rename };
};
