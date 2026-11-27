import { Notifier } from "../../../lib/store/notifier.ts";
import type { InitialSnapshot, ZulipEvent } from "../../../lib/zulip/types.ts";
import { RecentDmConversations } from "../../dms/store/recent-dm-conversations.ts";
import {
  MessageStore,
  type MessagesApi,
} from "../../messages/store/message-store.ts";
import { Outbox } from "../../messages/store/outbox.ts";
import { UserStore } from "../../users/store/user-store.ts";

/** For a store that never fetches or sends, as in tests of other parts. */
const OFFLINE_API: MessagesApi = {
  getMessages: () => Promise.reject(new Error("offline")),
  sendMessage: () => Promise.reject(new Error("offline")),
  markMessagesRead: () => Promise.reject(new Error("offline")),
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

  lastEventId: number;
  /** The latest events, newest first, for the debug screen. */
  eventLog: EventLogEntry[] = [];

  readonly users: UserStore;
  readonly recentDms: RecentDmConversations;
  readonly messages: MessageStore;

  constructor(init: {
    accountId: number;
    realmUrl: string;
    snapshot: InitialSnapshot;
    messagesApi?: MessagesApi;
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
    });
  }

  /** The store was replaced, or the account removed. */
  dispose(): void {
    this.messages.dispose();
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
        if (message) this.recentDms.handleMessage(message);
        break;
      }
      case "update_message_flags":
        this.messages.handleUpdateMessageFlagsEvent(event);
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
