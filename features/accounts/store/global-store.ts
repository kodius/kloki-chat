import { AppState } from "react-native";

import { PerAccountStore } from "@/features/account-store/store/per-account-store";
import { UpdateMachine } from "@/features/account-store/store/update-machine";
import {
  deleteApiKey,
  readAccounts,
  readApiKey,
  readKlokiSession,
  writeAccounts,
  writeApiKey,
  writeKlokiSession,
} from "@/features/accounts/helpers/account-storage";
import type { Account } from "@/features/accounts/types/account";
import { notifyHoneybadger } from "@/features/error-reporting/helpers/honeybadger";
import { apiNarrow } from "@/features/messages/helpers/narrow";
import { Outbox } from "@/features/messages/store/outbox";
import { Notifier } from "@/lib/store/notifier";
import { createZulipApi, type ZulipApi } from "@/lib/zulip/api-client";
import {
  getStreamTopics,
  subscribe,
  unsubscribe,
} from "@/lib/zulip/routes/channels";
import {
  setPresenceEnabled,
  updatePresence,
  updateStatus,
} from "@/lib/zulip/routes/users";
import { getEvents, registerQueue } from "@/lib/zulip/routes/events";
import { fetchEmojiData, getFileTemporaryUrl } from "@/lib/zulip/routes/files";
import {
  addReaction,
  getReadReceipts,
  markUnreadFromMessage,
  removeReaction,
  renameTopic,
  reportMessage,
  sendSubmessage,
  setChannelMuted,
  updateMessageFlags,
  updateUserTopic,
} from "@/lib/zulip/routes/message-actions";
import {
  editMessageContent,
  getMessages,
  getRawMessageContent,
  markMessagesRead,
  markNarrowBatchRead,
  sendChannelMessage,
  sendDirectMessage,
  setTypingStatus,
} from "@/lib/zulip/routes/messages";

type NewAccount = Omit<Account, "id"> & { apiKey: string };

/**
 * The app-wide state: which accounts are signed in, and the live store of
 * each one that has been opened.
 *
 * There is one, `globalStore`. It is loaded once at launch (`load`), before
 * the first screen draws.
 */
class GlobalStore extends Notifier {
  loaded = false;
  accounts: Account[] = [];
  /**
   * Kloki's own session token, kept from a sign-in through Kloki's web. It is
   * what lists the person's companies and switches between them.
   */
  klokiSession: string | null = null;

  private readonly apiKeys = new Map<number, string>();
  private readonly machines = new Map<number, UpdateMachine>();
  private readonly outboxes = new Map<number, Outbox>();

  async load(): Promise<void> {
    if (this.loaded) return;
    const [accounts, klokiSession] = await Promise.all([
      readAccounts(),
      readKlokiSession(),
    ]);
    const keys = await Promise.all(
      accounts.map((account) => readApiKey(account.id)),
    );
    // An account whose key is gone (a restore onto a new phone brings the
    // list but not the Keychain) can only be signed in to again.
    this.accounts = accounts.filter((_, index) => keys[index] !== null);
    this.accounts.forEach((account) => {
      this.apiKeys.set(account.id, keys[accounts.indexOf(account)]!);
    });
    if (this.accounts.length !== accounts.length) {
      await writeAccounts(this.accounts);
    }
    this.klokiSession = klokiSession;
    this.loaded = true;
    this.notify();
  }

  account(accountId: number): Account | null {
    return this.accounts.find((account) => account.id === accountId) ?? null;
  }

  /**
   * Adds an account, or renews the key of the one already here for the same
   * person on the same realm.
   */
  async insertAccount(account: NewAccount): Promise<Account> {
    const { apiKey, ...fields } = account;
    const existing = this.accounts.find(
      (other) =>
        other.realmUrl === fields.realmUrl && other.userId === fields.userId,
    );
    const id =
      existing?.id ??
      Math.max(0, ...this.accounts.map((other) => other.id)) + 1;
    const saved: Account = { ...fields, id };

    await writeApiKey(id, apiKey);
    this.apiKeys.set(id, apiKey);
    this.accounts = existing
      ? this.accounts.map((other) => (other.id === id ? saved : other))
      : [...this.accounts, saved];
    await writeAccounts(this.accounts);

    // A renewed key needs a new connection.
    this.disposeMachine(id);
    this.notify();
    return saved;
  }

  /**
   * A client for the account's API, for what isn't part of its live store
   * (registering for notifications). Null when there is no such account.
   */
  apiFor(accountId: number): ZulipApi | null {
    const account = this.account(accountId);
    const apiKey = this.apiKeys.get(accountId);
    if (!account || !apiKey) return null;
    return createZulipApi({
      realmUrl: account.realmUrl,
      auth: { email: account.email, apiKey },
    });
  }

  /**
   * Run before an account is removed, while its key still works: the place
   * to tell the server to stop sending it notifications. It must not keep
   * the removal from happening, so what it throws is dropped.
   */
  beforeRemoveAccount: ((accountId: number) => Promise<void>) | null = null;

  async removeAccount(accountId: number): Promise<void> {
    try {
      await this.beforeRemoveAccount?.(accountId);
    } catch {
      // Signing out goes ahead regardless.
    }
    this.disposeMachine(accountId);
    this.outboxes.delete(accountId);
    this.apiKeys.delete(accountId);
    this.accounts = this.accounts.filter((account) => account.id !== accountId);
    this.notify();
    await Promise.all([writeAccounts(this.accounts), deleteApiKey(accountId)]);
    // The Kloki session belongs to whoever is signed in; with nobody, it goes.
    if (this.accounts.length === 0) await this.setKlokiSession(null);
  }

  async setKlokiSession(session: string | null): Promise<void> {
    this.klokiSession = session;
    this.notify();
    await writeKlokiSession(session);
  }

  /**
   * The machine keeping this account's store alive, started on first use.
   * Null when there is no such account.
   */
  machine(accountId: number): UpdateMachine | null {
    const running = this.machines.get(accountId);
    if (running) return running;

    const account = this.account(accountId);
    const apiKey = this.apiKeys.get(accountId);
    if (!account || !apiKey) return null;

    const api = createZulipApi({
      realmUrl: account.realmUrl,
      auth: { email: account.email, apiKey },
    });
    const machine = new UpdateMachine({
      api: {
        registerQueue: () => registerQueue(api),
        getEvents: (args) => getEvents(api, args),
      },
      createStore: (snapshot) => {
        void this.updateAccountFromServer(accountId, {
          realmName: snapshot.realm_name,
          zulipVersion: snapshot.zulip_version,
          zulipFeatureLevel: snapshot.zulip_feature_level,
        });
        const outbox = this.outbox(accountId);
        outbox.dropSent();
        return new PerAccountStore({
          accountId,
          realmUrl: account.realmUrl,
          snapshot,
          outbox,
          messagesApi: {
            getMessages: (args) =>
              getMessages(api, { ...args, narrow: apiNarrow(args.narrow) }),
            sendMessage: ({ narrow, ...message }) =>
              narrow.kind === "dm"
                ? sendDirectMessage(api, {
                    ...message,
                    to: narrow.allRecipientIds,
                  })
                : sendChannelMessage(api, {
                    ...message,
                    channelId: narrow.channelId,
                    topic: narrow.topic,
                  }),
            markMessagesRead: (ids) => markMessagesRead(api, ids),
            getRawContent: (messageId) => getRawMessageContent(api, messageId),
            editContent: (args) => editMessageContent(api, args),
            // Only unread messages: an index the server has, which matters
            // in a narrow with a long history.
            markNarrowBatchRead: (args) =>
              markNarrowBatchRead(api, {
                ...args,
                narrow: [
                  ...apiNarrow(args.narrow),
                  { operator: "is", operand: "unread" },
                ],
              }),
          },
          channelsApi: {
            getTopics: (channelId) => getStreamTopics(api, channelId),
            subscribe: (name) => subscribe(api, name),
            unsubscribe: (name) => unsubscribe(api, name),
          },
          // Best effort: a lost typing notice isn't worth telling anyone.
          sendTypingStatus: (narrow, op) =>
            void setTypingStatus(
              api,
              narrow.kind === "dm"
                ? { op, to: narrow.allRecipientIds }
                : { op, channelId: narrow.channelId, topic: narrow.topic },
            ).catch(() => {}),
          fetchEmojiData: (url) => fetchEmojiData(url),
          presenceApi: {
            ping: (newUserInput) => updatePresence(api, { newUserInput }),
            isForeground: () => AppState.currentState === "active",
          },
          actions: {
            setStatus: (status) => updateStatus(api, status),
            setPresenceEnabled: (enabled) => setPresenceEnabled(api, enabled),
            addReaction: (messageId, emoji) =>
              addReaction(api, messageId, emoji),
            removeReaction: (messageId, emoji) =>
              removeReaction(api, messageId, emoji),
            setStarred: (messageId, starred) =>
              updateMessageFlags(api, {
                messageIds: [messageId],
                op: starred ? "add" : "remove",
                flag: "starred",
              }),
            markUnreadFrom: (narrow, messageId) =>
              markUnreadFromMessage(api, {
                narrow: apiNarrow(narrow),
                messageId,
              }),
            renameTopic: (messageId, topic) =>
              renameTopic(api, { messageId, topic }),
            setTopicVisibility: (channelId, topic, visibilityPolicy) =>
              updateUserTopic(api, { channelId, topic, visibilityPolicy }),
            setChannelMuted: (channelId, muted) =>
              setChannelMuted(api, { channelId, muted }),
            getReadReceipts: (messageId) => getReadReceipts(api, messageId),
            reportMessage: (messageId, reportType, description) =>
              reportMessage(api, { messageId, reportType, description }),
            sendSubmessage: (messageId, content) =>
              sendSubmessage(api, { messageId, content }),
            newestMessageId: async (narrow) => {
              const result = await getMessages(api, {
                narrow: apiNarrow(narrow),
                anchor: "newest",
                includeAnchor: true,
                numBefore: 1,
                numAfter: 0,
              });
              return result.messages.at(-1)?.id ?? null;
            },
          },
          getFileTemporaryUrl: (file) => getFileTemporaryUrl(api, file),
          authHeaders: { Authorization: api.authorization ?? "" },
        });
      },
      reportError: (error, context) =>
        notifyHoneybadger(error, { ...context, realm: account.realmUrl }),
    });
    machine.subscribe(() => {
      // The server refused the key: the account can't do anything any more.
      if (machine.state.status === "unauthorized") {
        void this.removeAccount(accountId);
      }
    });
    this.machines.set(accountId, machine);
    machine.start();
    return machine;
  }

  /** The account's unsent messages, kept across its stores. */
  private outbox(accountId: number): Outbox {
    let outbox = this.outboxes.get(accountId);
    if (!outbox) {
      outbox = new Outbox();
      this.outboxes.set(accountId, outbox);
    }
    return outbox;
  }

  /** The app came to the foreground: retry now whatever was backing off. */
  wakeAll(): void {
    for (const machine of this.machines.values()) {
      machine.wake();
      if (machine.state.status === "ready") machine.state.store.presence.wake();
    }
  }

  private disposeMachine(accountId: number): void {
    this.machines.get(accountId)?.dispose();
    this.machines.delete(accountId);
  }

  private async updateAccountFromServer(
    accountId: number,
    fields: Pick<Account, "realmName" | "zulipVersion" | "zulipFeatureLevel">,
  ): Promise<void> {
    const account = this.account(accountId);
    if (!account) return;
    const changed = (Object.keys(fields) as (keyof typeof fields)[]).some(
      (key) => account[key] !== fields[key],
    );
    if (!changed) return;
    this.accounts = this.accounts.map((other) =>
      other.id === accountId ? { ...other, ...fields } : other,
    );
    this.notify();
    await writeAccounts(this.accounts);
  }
}

export const globalStore = new GlobalStore();
