import notifee, {
  AndroidImportance,
  AndroidStyle,
  type AndroidMessagingStyleMessage,
} from "@notifee/react-native";

import {
  conversationTag,
  conversationTitle,
  type MessagePush,
  type RemovePush,
} from "@/features/push/model/payload";

/**
 * Android shows its own notifications: the server sends only data, and this
 * turns it into one notification per conversation, in the system's
 * messaging style, that grows as messages come and goes when they are read.
 */

const CHANNEL_ID = "messages";
/** Kloki's primary: the small icon and the accents take it. */
const COLOR = "#4F46E5";
/** How many of a conversation's messages one notification keeps. */
const MAX_MESSAGES = 12;

type Kept = {
  id: number;
  text: string;
  time: number;
  sender: string;
  avatar: string | null;
};

/** A stable, short id for a conversation's notification. */
const notificationId = (tag: string): string => {
  let hash = 0;
  for (let index = 0; index < tag.length; index++) {
    hash = (hash * 31 + tag.charCodeAt(index)) | 0;
  }
  return `conversation-${hash}`;
};

const groupId = (push: { realmUrl: string; userId: number }): string =>
  `${push.realmUrl}|${push.userId}`;

const ensureChannel = (): Promise<string> =>
  notifee.createChannel({
    id: CHANNEL_ID,
    name: "Messages",
    importance: AndroidImportance.HIGH,
    vibration: true,
  });

const readKept = (data: Record<string, unknown> | undefined): Kept[] => {
  try {
    const parsed: unknown = JSON.parse(String(data?.messages ?? "[]"));
    return Array.isArray(parsed) ? (parsed as Kept[]) : [];
  } catch {
    return [];
  }
};

const show = async (args: {
  id: string;
  title: string;
  isGroup: boolean;
  group: string;
  kept: Kept[];
  /** What a tap needs to find the conversation again. */
  route: Record<string, string>;
}): Promise<void> => {
  const messages: AndroidMessagingStyleMessage[] = args.kept.map((message) => ({
    text: message.text,
    timestamp: message.time,
    person: {
      name: message.sender,
      ...(message.avatar ? { icon: message.avatar } : {}),
    },
  }));
  const last = args.kept[args.kept.length - 1];
  await notifee.displayNotification({
    id: args.id,
    title: args.title,
    body: last?.text,
    data: { ...args.route, messages: JSON.stringify(args.kept) },
    android: {
      channelId: await ensureChannel(),
      color: COLOR,
      groupId: args.group,
      pressAction: { id: "default" },
      ...(last?.avatar
        ? { largeIcon: last.avatar, circularLargeIcon: true }
        : {}),
      style: {
        type: AndroidStyle.MESSAGING,
        person: { name: "You" },
        title: args.isGroup ? args.title : undefined,
        group: args.isGroup,
        messages,
      },
    },
  });
};

/** Adds a message to its conversation's notification, making it if needed. */
export const displayMessagePush = async (push: MessagePush): Promise<void> => {
  const tag = conversationTag(push);
  const id = notificationId(tag);
  const shown = (await notifee.getDisplayedNotifications()).find(
    (entry) => entry.id === id,
  );
  const kept = readKept(shown?.notification.data);
  if (kept.some((message) => message.id === push.messageId)) return;
  kept.push({
    id: push.messageId,
    text: push.content,
    time: push.time ?? Date.now(),
    sender: push.senderFullName,
    avatar: push.senderAvatarUrl,
  });

  await show({
    id,
    title: conversationTitle(push),
    isGroup:
      push.narrow.kind === "topic" || push.narrow.allRecipientIds.length > 2,
    group: groupId(push),
    kept: kept.slice(-MAX_MESSAGES),
    route: {
      tag,
      realm_url: push.realmUrl,
      user_id: String(push.userId),
      sender_id: String(push.senderId),
      zulip_message_id: String(push.messageId),
      event: "message",
      ...(push.narrow.kind === "topic"
        ? {
            stream_id: String(push.narrow.channelId),
            topic: push.narrow.topic,
            ...(push.channelName ? { stream: push.channelName } : {}),
          }
        : { pm_users: push.narrow.allRecipientIds.join(",") }),
    },
  });
};

/**
 * Takes read messages out of the notifications that hold them; a
 * notification left with none is removed.
 */
export const removeReadMessages = async (push: RemovePush): Promise<void> => {
  const read = new Set(push.messageIds);
  const group = groupId(push);
  for (const entry of await notifee.getDisplayedNotifications()) {
    const { notification } = entry;
    if (!entry.id || notification.android?.groupId !== group) continue;
    const kept = readKept(notification.data);
    const left = kept.filter((message) => !read.has(message.id));
    if (left.length === kept.length) continue;
    if (left.length === 0) {
      await notifee.cancelNotification(entry.id);
      continue;
    }
    const { messages: _messages, ...route } = (notification.data ??
      {}) as Record<string, string>;
    await show({
      id: entry.id,
      title: notification.title ?? "",
      isGroup:
        notification.android?.style?.type === AndroidStyle.MESSAGING &&
        notification.android.style.group === true,
      group,
      kept: left,
      route,
    });
  }
};
