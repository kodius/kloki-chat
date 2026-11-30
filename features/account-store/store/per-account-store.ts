import { Notifier } from "../../../lib/store/notifier.ts";
import type {
  ChannelTopic,
  CustomProfileField,
  InitialSnapshot,
  Message,
  Reaction,
  ZulipEvent,
} from "../../../lib/zulip/types.ts";
import { ChannelStore } from "../../channels/store/channel-store.ts";
import { Topics } from "../../channels/store/topics.ts";
import { EmojiStore } from "../../emoji/store/emoji-store.ts";
import { RecentDmConversations } from "../../dms/store/recent-dm-conversations.ts";
import type { Narrow, SendableNarrow } from "../../messages/helpers/narrow.ts";
import {
  MessageStore,
  type MessagesApi,
} from "../../messages/store/message-store.ts";
import { Outbox } from "../../messages/store/outbox.ts";
import { Presence, type UserPresence } from "../../presence/store/presence.ts";
import { SavedSnippets } from "../../snippets/store/saved-snippets.ts";
import {
  TypingNotifier,
  TypingStatus,
} from "../../typing/store/typing-status.ts";
import { UserGroupStore } from "../../user-groups/store/user-group-store.ts";
import { UserStatusStore } from "../../user-status/store/user-status.ts";
import { Unreads } from "../../unreads/store/unreads.ts";
import { UserStore } from "../../users/store/user-store.ts";

/** The requests about channels that screens make through the store. */
export type ChannelsApi = {
  getTopics: (channelId: number) => Promise<ChannelTopic[]>;
  subscribe: (channelName: string) => Promise<void>;
  unsubscribe: (channelName: string) => Promise<void>;
};

/** For a store that never fetches or sends, as in tests of other parts. */
const OFFLINE_API: MessagesApi = {
  getMessages: () => Promise.reject(new Error("offline")),
  sendMessage: () => Promise.reject(new Error("offline")),
  markMessagesRead: () => Promise.reject(new Error("offline")),
  markNarrowBatchRead: () => Promise.reject(new Error("offline")),
  getRawContent: () => Promise.reject(new Error("offline")),
  editContent: () => Promise.reject(new Error("offline")),
};

const OFFLINE_CHANNELS_API: ChannelsApi = {
  getTopics: () => Promise.reject(new Error("offline")),
  subscribe: () => Promise.reject(new Error("offline")),
  unsubscribe: () => Promise.reject(new Error("offline")),
};

/**
 * Requests that ask the server to change something. None changes the store:
 * the change comes back as an event.
 */
export type ActionsApi = {
  addReaction: (messageId: number, emoji: ReactionEmoji) => Promise<void>;
  removeReaction: (messageId: number, emoji: ReactionEmoji) => Promise<void>;
  setStarred: (messageId: number, starred: boolean) => Promise<void>;
  /** Marks the message and all after it in the narrow as unread. */
  markUnreadFrom: (narrow: Narrow, messageId: number) => Promise<void>;
  /** Gives a whole topic another name; `messageId` is any message in it. */
  renameTopic: (messageId: number, topic: string) => Promise<void>;
  /** `policy` is one of `TOPIC_VISIBILITY`. */
  setTopicVisibility: (
    channelId: number,
    topic: string,
    policy: 0 | 1 | 2 | 3,
  ) => Promise<void>;
  setChannelMuted: (channelId: number, muted: boolean) => Promise<void>;
  getReadReceipts: (messageId: number) => Promise<number[]>;
  reportMessage: (
    messageId: number,
    reportType: string,
    description: string,
  ) => Promise<void>;
  sendSubmessage: (messageId: number, content: string) => Promise<void>;
  /** The id of the newest message in the narrow; null if it is empty. */
  newestMessageId: (narrow: Narrow) => Promise<number | null>;
  /** Sets the user's own status; null for the emoji, or "" for the text, clears it. */
  setStatus: (status: {
    text: string;
    emoji: { name: string; code: string; reactionType: string } | null;
  }) => Promise<void>;
  setPresenceEnabled: (enabled: boolean) => Promise<void>;
};

export type ReactionEmoji = Pick<
  Reaction,
  "emoji_name" | "emoji_code" | "reaction_type"
>;

const offline = () => Promise.reject(new Error("offline"));
const OFFLINE_ACTIONS: ActionsApi = {
  addReaction: offline,
  removeReaction: offline,
  setStarred: offline,
  markUnreadFrom: offline,
  renameTopic: offline,
  setTopicVisibility: offline,
  setChannelMuted: offline,
  getReadReceipts: offline,
  reportMessage: offline,
  sendSubmessage: offline,
  newestMessageId: offline,
  setStatus: offline,
  setPresenceEnabled: offline,
};

/** How many events the debug log keeps. */
const EVENT_LOG_SIZE = 50;

export type EventLogEntry = {
  id: number;
  type: string;
  op: string | null;
  receivedAt: number;
};

/**
 * Everything the app knows about one account's realm.
 *
 * Built from the server's initial snapshot (`POST /register`) and kept current
 * by applying each event of the queue that came with it, in order, through
 * `handleEvent`. It is never patched any other way: when the queue is lost,
 * the whole store is thrown away and a new one is built from a new snapshot.
 *
 * This is the root. Each kind of data (users, channels, messages, unreads…)
 * gets a store of its own as it is built, owned by this one, created here from
 * the snapshot and fed from `handleEvent`.
 */
export class PerAccountStore extends Notifier {
  readonly accountId: number;
  readonly realmUrl: string;
  readonly queueId: string;
  readonly selfUserId: number;
  readonly zulipVersion: string;
  readonly zulipFeatureLevel: number;
  /**
   * How long a poll may stay open before it is taken for dead. The server's
   * own figure: its heartbeat interval plus a margin.
   */
  readonly longpollTimeoutMs: number;
  /** For fetching the realm's own files (uploads, avatars) outside the API. */
  readonly authHeaders: Record<string, string>;

  realmName: string;
  realmIconUrl: string;
  selfFullName: string;
  selfEmail: string;
  /** Whether others are shown when this user is around. */
  presenceEnabled: boolean;
  /** Whether a channel message must name a topic. */
  mandatoryTopics: boolean;
  /** What the topic with the empty name is called. */
  emptyTopicDisplayName: string;

  lastEventId: number;
  /** The latest events, newest first, for the debug screen. */
  eventLog: EventLogEntry[] = [];

  readonly users: UserStore;
  readonly recentDms: RecentDmConversations;
  readonly messages: MessageStore;
  readonly channels: ChannelStore;
  readonly unreads: Unreads;
  readonly topics: Topics;
  readonly userGroups: UserGroupStore;
  readonly emoji: EmojiStore;
  readonly savedSnippets: SavedSnippets;
  readonly presence: Presence;
  readonly userStatus: UserStatusStore;
  /** The fields the realm added to profiles, as the server lists them. */
  customProfileFields: CustomProfileField[];
  /** The largest file the realm takes, in bytes; 0 when it takes none. */
  readonly maxUploadBytes: number;
  /** Who is typing where. */
  readonly typing: TypingStatus;
  /** Tells the server when the user is typing. */
  readonly typingNotifier: TypingNotifier;
  readonly channelsApi: ChannelsApi;
  /** What a user can do to a message, a topic or a channel. */
  readonly actions: ActionsApi;
  /**
   * A short-lived URL, relative to the realm, at which an uploaded file can
   * be had without the account.
   */
  readonly getFileTemporaryUrl: (file: {
    realmId: number;
    filename: string;
  }) => Promise<string>;

  constructor(init: {
    accountId: number;
    realmUrl: string;
    snapshot: InitialSnapshot;
    messagesApi?: MessagesApi;
    channelsApi?: ChannelsApi;
    actions?: ActionsApi;
    presenceApi?: {
      ping: (newUserInput: boolean) => Promise<Record<string, UserPresence>>;
      isForeground: () => boolean;
    };
    fetchEmojiData?: (url: string) => Promise<Record<string, string[]>>;
    sendTypingStatus?: (narrow: SendableNarrow, op: "start" | "stop") => void;
    getFileTemporaryUrl?: PerAccountStore["getFileTemporaryUrl"];
    outbox?: Outbox;
    authHeaders?: Record<string, string>;
  }) {
    super();
    const { snapshot } = init;
    this.accountId = init.accountId;
    this.realmUrl = init.realmUrl;
    this.queueId = snapshot.queue_id;
    this.lastEventId = snapshot.last_event_id;
    this.selfUserId = snapshot.user_id;
    this.zulipVersion = snapshot.zulip_version;
    this.zulipFeatureLevel = snapshot.zulip_feature_level;
    this.longpollTimeoutMs =
      snapshot.event_queue_longpoll_timeout_seconds * 1000;
    this.realmName = snapshot.realm_name;
    this.realmIconUrl = snapshot.realm_icon_url;
    this.selfFullName = snapshot.full_name;
    this.selfEmail = snapshot.email;
    this.authHeaders = init.authHeaders ?? {};
    this.mandatoryTopics = snapshot.realm_mandatory_topics;
    this.presenceEnabled = snapshot.user_settings?.presence_enabled ?? true;
    this.emptyTopicDisplayName =
      snapshot.realm_empty_topic_display_name ?? "general chat";
    this.channelsApi = init.channelsApi ?? OFFLINE_CHANNELS_API;
    this.actions = init.actions ?? OFFLINE_ACTIONS;
    this.getFileTemporaryUrl =
      init.getFileTemporaryUrl ?? (() => Promise.reject(new Error("offline")));

    this.channels = new ChannelStore(snapshot);
    this.unreads = new Unreads({
      initial: snapshot.unread_msgs,
      selfUserId: snapshot.user_id,
      channels: this.channels,
    });
    this.userGroups = new UserGroupStore(snapshot);
    this.userStatus = new UserStatusStore(snapshot.user_status);
    this.customProfileFields = snapshot.custom_profile_fields ?? [];
    this.presence = new Presence({
      initial: snapshot.presences,
      offlineThresholdSeconds:
        snapshot.server_presence_offline_threshold_seconds ?? 140,
      pingIntervalMs:
        (snapshot.server_presence_ping_interval_seconds ?? 60) * 1000,
      ping:
        init.presenceApi?.ping ?? (() => Promise.reject(new Error("offline"))),
      isForeground: init.presenceApi?.isForeground ?? (() => false),
    });
    if (init.presenceApi) this.presence.start();
    this.savedSnippets = new SavedSnippets(snapshot);
    this.maxUploadBytes =
      (snapshot.max_file_upload_size_mib ?? 0) * 1024 * 1024;
    const emojiDataUrl = snapshot.server_emoji_data_url;
    this.emoji = new EmojiStore({
      snapshot,
      fetchData: () =>
        emojiDataUrl && init.fetchEmojiData
          ? init.fetchEmojiData(emojiDataUrl)
          : Promise.reject(new Error("offline")),
    });
    this.typing = new TypingStatus({
      selfUserId: snapshot.user_id,
      expiryMs:
        snapshot.server_typing_started_expiry_period_milliseconds ?? 15_000,
    });
    this.typingNotifier = new TypingNotifier({
      send: init.sendTypingStatus ?? (() => {}),
      startedWaitMs:
        snapshot.server_typing_started_wait_period_milliseconds ?? 10_000,
      stoppedWaitMs:
        snapshot.server_typing_stopped_wait_period_milliseconds ?? 5_000,
    });
    this.topics = new Topics((channelId) =>
      this.channelsApi.getTopics(channelId),
    );

    this.users = new UserStore(snapshot);
    this.recentDms = new RecentDmConversations(
      snapshot.recent_private_conversations,
      snapshot.user_id,
    );
    this.messages = new MessageStore({
      api: init.messagesApi ?? OFFLINE_API,
      outbox: init.outbox ?? new Outbox(),
      selfUserId: snapshot.user_id,
      queueId: snapshot.queue_id,
      isVisible: (narrow, message) => this.isMessageVisible(narrow, message),
    });
  }

  /**
   * Whether muting leaves the message in a list of the narrow: a channel's
   * list drops its muted topics, the combined feed whatever is muted at all.
   * A narrow that names its conversation, or asks for particular messages
   * (mentions, starred), shows them regardless.
   */
  private isMessageVisible(narrow: Narrow, message: Message): boolean {
    if (typeof message.stream_id !== "number") return true;
    if (narrow.kind === "channel") {
      return this.channels.isTopicVisibleInChannel(
        narrow.channelId,
        message.subject,
      );
    }
    if (narrow.kind === "combined") {
      return this.channels.isTopicVisible(message.stream_id, message.subject);
    }
    return true;
  }

  /** The store was replaced, or the account removed. */
  dispose(): void {
    this.messages.dispose();
    this.topics.dispose();
    this.typing.dispose();
    this.emoji.dispose();
    this.presence.dispose();
    this.typingNotifier.dispose();
  }

  /**
   * Applies one event. Called for every event of the queue, in order.
   *
   * An event this app doesn't know is skipped. A throw from here means the
   * store may be half-updated, so the caller replaces it.
   */
  handleEvent(event: ZulipEvent, now: number = Date.now()): void {
    switch (event.type) {
      case "realm":
        this.handleRealmEvent(event);
        break;
      case "realm_user":
        this.users.handleRealmUserEvent(event);
        this.handleRealmUserEvent(event);
        break;
      case "message": {
        const message = this.messages.handleMessageEvent(event);
        if (message) {
          this.recentDms.handleMessage(message);
          this.unreads.handleMessage(message);
          this.topics.handleMessage(message);
        }
        break;
      }
      case "update_message_flags":
        this.messages.handleUpdateMessageFlagsEvent(event);
        this.unreads.handleUpdateMessageFlagsEvent(event);
        break;
      case "user_settings":
        if (
          event.op === "update" &&
          event.property === "presence_enabled" &&
          typeof event.value === "boolean"
        ) {
          this.presenceEnabled = event.value;
        }
        break;
      case "user_status":
        this.userStatus.handleUserStatusEvent(event);
        break;
      case "custom_profile_fields":
        if (Array.isArray(event.fields)) {
          this.customProfileFields = event.fields as CustomProfileField[];
        }
        break;
      case "user_group":
        this.userGroups.handleUserGroupEvent(event);
        break;
      case "saved_snippets":
        this.savedSnippets.handleSavedSnippetsEvent(event);
        break;
      case "realm_emoji":
        this.emoji.handleRealmEmojiEvent(event);
        break;
      case "typing":
        this.typing.handleTypingEvent(event);
        break;
      case "update_message":
        this.messages.handleUpdateMessageEvent(event);
        this.unreads.handleUpdateMessageEvent(event);
        this.topics.handleUpdateMessageEvent(event);
        break;
      case "reaction":
        this.messages.handleReactionEvent(event);
        break;
      case "submessage":
        this.messages.handleSubmessageEvent(event);
        break;
      case "delete_message":
        this.messages.handleDeleteMessageEvent(event);
        this.unreads.handleDeleteMessageEvent(event);
        break;
      case "stream":
        this.channels.handleStreamEvent(event);
        break;
      case "subscription":
        this.channels.handleSubscriptionEvent(event);
        break;
      case "user_topic":
        this.channels.handleUserTopicEvent(event);
        break;
    }

    this.lastEventId = event.id;
    this.eventLog = [
      { id: event.id, type: event.type, op: event.op ?? null, receivedAt: now },
      ...this.eventLog,
    ].slice(0, EVENT_LOG_SIZE);
    this.notify();
  }

  private handleRealmEvent(event: ZulipEvent): void {
    if (event.op === "update" && event.property === "name") {
      if (typeof event.value === "string") this.realmName = event.value;
    } else if (event.op === "update" && event.property === "mandatory_topics") {
      if (typeof event.value === "boolean") this.mandatoryTopics = event.value;
    } else if (event.op === "update_dict" && event.property === "default") {
      const data = event.data as Record<string, unknown> | undefined;
      if (typeof data?.name === "string") this.realmName = data.name;
    } else if (event.op === "update_dict" && event.property === "icon") {
      const data = event.data as Record<string, unknown> | undefined;
      if (typeof data?.icon_url === "string") this.realmIconUrl = data.icon_url;
    }
  }

  private handleRealmUserEvent(event: ZulipEvent): void {
    if (event.op !== "update") return;
    const person = event.person as Record<string, unknown> | undefined;
    if (person?.user_id !== this.selfUserId) return;
    if (typeof person.full_name === "string")
      this.selfFullName = person.full_name;
    if (typeof person.new_email === "string") this.selfEmail = person.new_email;
  }
}
