import { Redirect, Stack, useRouter } from "expo-router";
import { File, Users } from "lucide-react-native";
import { useEffect, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from "react-native";

import { FULL_SCREEN_SCROLL } from "@/components/ui/full-screen-scroll";
import { _Button } from "@/components/ui/button";
import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { topicResults } from "@/features/autocomplete/model/channel-results";
import { ChannelIcon } from "@/features/channels/components/channel-icon";
import { groupSubscriptions } from "@/features/channels/helpers/sort-subscriptions";
import { topicDisplayName } from "@/features/channels/helpers/topic-display";
import { uploadFile } from "@/features/compose/helpers/upload-file";
import { fileLink } from "@/features/compose/helpers/upload-text";
import { conversationTitle } from "@/features/dms/helpers/conversation-title";
import {
  narrowPath,
  otherRecipientIds,
  topicNarrow,
  type DmNarrow,
  type SendableNarrow,
} from "@/features/messages/helpers/narrow";
import { sharedMessageContent } from "@/features/share/helpers/share-content";
import { pendingShare } from "@/features/share/store/pending-share";
import { UserAvatar } from "@/features/users/components/user-avatar";
import { useThemeColor } from "@/hooks/use-theme-color";
import { FONT_FAMILY } from "@/lib/fonts";
import { interpolate } from "@/lib/i18n/interpolate";
import { useMessages } from "@/lib/i18n/use-messages";
import { useWatch } from "@/lib/store/use-watch";

type Destination =
  { kind: "dm"; narrow: DmNarrow } | { kind: "channel"; channelId: number };

/**
 * Sends what another app shared: pick a DM conversation or a channel (and
 * its topic), add a word if wanted, send. Files are uploaded first, and
 * the message links them.
 */
export const ShareScreen = () => {
  const m = useMessages();
  const router = useRouter();
  const store = usePerAccountStore();
  const share = useWatch(pendingShare);
  const topicsStore = useWatch(store.topics);
  const foreground = useThemeColor("--foreground");
  const muted = useThemeColor("--muted-foreground");
  const [destination, setDestination] = useState<Destination | null>(null);
  const [topic, setTopic] = useState("");
  const [text, setText] = useState(share.content?.text ?? "");
  const [progress, setProgress] = useState<string | null>(null);

  const channelId =
    destination?.kind === "channel" ? destination.channelId : null;
  useEffect(() => {
    if (channelId !== null) store.topics.fetch(channelId).catch(() => {});
  }, [channelId, store]);

  const content = share.content;
  if (!content) return <Redirect href={`/account/${store.accountId}`} />;

  const cancel = () => {
    pendingShare.set(null);
    router.dismissAll();
    router.replace(`/account/${store.accountId}`);
  };

  const narrow: SendableNarrow | null =
    destination === null
      ? null
      : destination.kind === "dm"
        ? destination.narrow
        : store.mandatoryTopics && topic.trim() === ""
          ? null
          : topicNarrow(destination.channelId, topic.trim());

  const send = async () => {
    if (!narrow) return;
    try {
      const links: string[] = [];
      for (const [index, file] of content.files.entries()) {
        if (file.size !== null && file.size > store.maxUploadBytes) {
          throw new Error(
            interpolate(m.compose.fileTooLargeMessage, {
              name: file.name,
              size: Math.floor(store.maxUploadBytes / (1024 * 1024)),
            }),
          );
        }
        setProgress(
          interpolate(m.share.uploading, {
            current: index + 1,
            total: content.files.length,
          }),
        );
        const path = await uploadFile({
          realmUrl: store.realmUrl,
          headers: store.authHeaders,
          file,
          onProgress: () => {},
        }).done;
        links.push(fileLink(file.name, path));
      }
      const message = sharedMessageContent(text, links);
      if (message === "") return;
      await store.messages.sendMessage(narrow, message);
      pendingShare.set(null);
      // The account's home under the conversation, so that "back" leads
      // somewhere.
      router.dismissAll();
      router.replace(`/account/${store.accountId}`);
      router.push(narrowPath(store.accountId, narrow));
    } catch (error) {
      setProgress(null);
      Alert.alert(
        m.share.failed,
        error instanceof Error && !error.message.startsWith("upload:")
          ? error.message
          : undefined,
      );
    }
  };

  const { pinned, other } = groupSubscriptions(
    store.channels.subscriptions.values(),
  );
  const input = "rounded-xl bg-card px-4 text-base";
  const inputStyle = { fontFamily: FONT_FAMILY, color: foreground };

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentInsetAdjustmentBehavior="automatic"
      {...FULL_SCREEN_SCROLL}
      contentContainerStyle={{ paddingBottom: 40 }}
    >
      <Stack.Screen
        options={{
          title: m.share.title,
          headerBackVisible: false,
          headerLeft: () => (
            <Pressable
              accessibilityRole="button"
              hitSlop={12}
              onPress={cancel}
              // Android's header puts the title right against it.
              style={
                Platform.OS === "android" ? { marginRight: 16 } : undefined
              }
            >
              <_Text variant="body" className="text-primary">
                {m.channels.cancel}
              </_Text>
            </Pressable>
          ),
        }}
      />

      <View className="gap-2 px-screen pt-4">
        {content.files.map((file) => (
          <View key={file.uri} className="flex-row items-center gap-2">
            <File size={18} color={muted} />
            <_Text variant="body" numberOfLines={1} className="flex-1">
              {file.name}
            </_Text>
          </View>
        ))}
        <TextInput
          value={text}
          onChangeText={setText}
          multiline
          placeholder={m.share.addText}
          placeholderTextColor={muted}
          className={`${input} max-h-40 min-h-12 py-3`}
          style={inputStyle}
        />
      </View>

      {destination === null ? (
        <>
          <_Text variant="eyebrow" className="px-screen pb-1 pt-6">
            {m.share.to}
          </_Text>
          {[...pinned, ...other].map((channel) => (
            <Pressable
              key={`c${channel.stream_id}`}
              accessibilityRole="button"
              onPress={() =>
                setDestination({
                  kind: "channel",
                  channelId: channel.stream_id,
                })
              }
              className="flex-row items-center gap-3 px-screen py-2 active:bg-card"
            >
              <ChannelIcon channel={channel} color={channel.color} />
              <_Text variant="subheading" numberOfLines={1} className="flex-1">
                {channel.name}
              </_Text>
            </Pressable>
          ))}
          {store.recentDms.sorted.map((entry) => {
            const others = otherRecipientIds(entry.narrow, store.selfUserId);
            return (
              <Pressable
                key={entry.narrow.key}
                accessibilityRole="button"
                onPress={() =>
                  setDestination({ kind: "dm", narrow: entry.narrow })
                }
                className="flex-row items-center gap-3 px-screen py-2 active:bg-card"
              >
                {others.length > 1 ? (
                  <View className="size-8 items-center justify-center rounded-full bg-primary-100">
                    <Users size={16} color={muted} />
                  </View>
                ) : (
                  <UserAvatar
                    userId={others[0] ?? store.selfUserId}
                    size={32}
                  />
                )}
                <_Text
                  variant="subheading"
                  numberOfLines={1}
                  className="flex-1"
                >
                  {conversationTitle(store, entry.narrow, m.dms.you)}
                </_Text>
              </Pressable>
            );
          })}
        </>
      ) : (
        <View className="gap-3 px-screen pt-6">
          <Pressable
            accessibilityRole="button"
            disabled={progress !== null}
            onPress={() => setDestination(null)}
            className="rounded-xl bg-card px-4 py-3 active:opacity-60"
          >
            <_Text variant="caption">{m.share.to}</_Text>
            <_Text variant="subheading" numberOfLines={1}>
              {destination.kind === "dm"
                ? conversationTitle(
                    store,
                    destination.narrow as never,
                    m.dms.you,
                  )
                : `#${store.channels.streams.get(destination.channelId)?.name ?? ""}`}
            </_Text>
          </Pressable>

          {destination.kind === "channel" ? (
            <>
              <TextInput
                value={topic}
                onChangeText={setTopic}
                maxLength={60}
                placeholder={
                  store.mandatoryTopics
                    ? m.conversation.topicPlaceholder
                    : store.emptyTopicDisplayName
                }
                placeholderTextColor={muted}
                className={`${input} h-12 font-semibold`}
                style={inputStyle}
              />
              <View className="flex-row flex-wrap gap-2">
                {topicResults(
                  topic,
                  topicsStore.channelTopics(destination.channelId) ?? [],
                  store.emptyTopicDisplayName,
                )
                  .slice(0, 8)
                  .map((name) => (
                    <Pressable
                      key={name.toLowerCase()}
                      accessibilityRole="button"
                      onPress={() => setTopic(name)}
                      className="rounded-full bg-card px-3 py-1.5 active:opacity-60"
                    >
                      <_Text variant="label">
                        {topicDisplayName(name, store.emptyTopicDisplayName)}
                      </_Text>
                    </Pressable>
                  ))}
              </View>
            </>
          ) : null}

          <_Button
            loading={progress !== null}
            loadingLabel={progress ?? undefined}
            disabled={
              narrow === null ||
              (text.trim() === "" && content.files.length === 0)
            }
            onPress={() => void send()}
          >
            {m.share.send}
          </_Button>
        </View>
      )}
    </ScrollView>
  );
};
