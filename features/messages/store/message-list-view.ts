import { BackoffMachine } from "../../../lib/backoff.ts";
import { Notifier } from "../../../lib/store/notifier.ts";
import type {
  Message,
  Submessage,
  ZulipEvent,
} from "../../../lib/zulip/types.ts";
import { applyReactionEvent } from "../../reactions/model/reactions.ts";
import {
  narrowContainsMessage,
  topicKey,
  topicNarrow,
  type Narrow,
  type TopicNarrow,
} from "../helpers/narrow.ts";

export const FETCH_BATCH_SIZE = 100;

export type Anchor = "newest" | "first_unread" | number;

export type InitialAnchor = "first_unread" | "newest" | number;

export type GetMessagesArgs = {
  narrow: Narrow;
  anchor: Anchor;
  includeAnchor: boolean;
  numBefore: number;
  numAfter: number;
};

export type GetMessagesResult = {
  messages: Message[];
  /** The message id the server resolved the anchor to. */
  anchor: number;
  foundOldest: boolean;
  foundNewest: boolean;
};

/**
 * - `unstarted`, `fetchingInitial`: nothing to show yet.
 * - `idle`: ready to fetch more.
 * - `fetchingOlder`, `fetchingNewer`: a fetch of more messages is out.
 * - `backoff`: a fetch failed; wait before the next.
 * - `failed`: the first fetch failed; `fetchInitial` starts over.
 */
export type FetchStatus =
  | "unstarted"
  | "fetchingInitial"
  | "idle"
  | "fetchingOlder"
  | "fetchingNewer"
  | "backoff"
  | "failed";

/**
 * The messages of one narrow, oldest first: a contiguous window of the
 * conversation, grown at either end on demand.
 *
 * It opens around the first unread message (or at the newest when all is
 * read), and `fetchOlder` / `fetchNewer` extend it. New messages arrive
 * through the store's events (`handleMessage`), and are added only once the
 * window reaches the newest end, so the list never has a gap in it.
 */
export class MessageListView extends Notifier {
  readonly narrow: Narrow;
  messages: Message[] = [];
  status: FetchStatus = "unstarted";
  haveOldest = false;
  haveNewest = false;
  /**
   * Where the list should open: the first unread message when the first fetch
   * found one, else null (open at the newest).
   */
  initialAnchorMessageId: number | null = null;
  /**
   * The message the list was asked to open at (a link to it was followed),
   * or the nearest one after it if it isn't in the narrow.
   */
  initialTargetMessageId: number | null = null;
  /**
   * Each message that was the oldest loaded when an older batch came in.
   * They keep showing their sender, so that no row above the screen changes
   * when a batch is prepended; see `buildListItems`.
   */
  readonly runStartIds = new Set<number>();
  /** Where this list's topic went, when all of it was moved or renamed. */
  movedTo: TopicNarrow | null = null;

  private readonly getMessages: (
    args: GetMessagesArgs,
  ) => Promise<GetMessagesResult>;
  private readonly selfUserId: number;
  private readonly isVisible: (message: Message) => boolean;
  private readonly initialAnchor: InitialAnchor;
  /**
   * The ends of what was fetched, which may lie beyond the ends of
   * `messages`: a batch can be all hidden messages.
   */
  private oldestFetchedId: number | null = null;
  private newestFetchedId: number | null = null;
  private disposed = false;
  private backoff: BackoffMachine | null = null;

  constructor(init: {
    narrow: Narrow;
    selfUserId: number;
    getMessages: (args: GetMessagesArgs) => Promise<GetMessagesResult>;
    /** Messages failing this are left out, as those of a muted topic. */
    isVisible?: (message: Message) => boolean;
    /**
     * Where to open: the first unread message when not given; a number is
     * the id of a message to open at.
     */
    anchor?: InitialAnchor;
  }) {
    super();
    this.isVisible = init.isVisible ?? (() => true);
    this.initialAnchor = init.anchor ?? "first_unread";
    this.narrow = init.narrow;
    this.selfUserId = init.selfUserId;
    this.getMessages = init.getMessages;
  }

  dispose(): void {
    this.disposed = true;
  }

  private setStatus(status: FetchStatus): void {
    this.status = status;
    this.notify();
  }

  async fetchInitial(): Promise<void> {
    if (this.status !== "unstarted" && this.status !== "failed") return;
    this.setStatus("fetchingInitial");
    let result: GetMessagesResult;
    try {
      result = await this.getMessages({
        narrow: this.narrow,
        anchor: this.initialAnchor,
        includeAnchor: true,
        numBefore: FETCH_BATCH_SIZE,
        numAfter: this.initialAnchor === "newest" ? 0 : FETCH_BATCH_SIZE,
      });
    } catch {
      if (!this.disposed) this.setStatus("failed");
      return;
    }
    if (this.disposed) return;
    this.take(result);
    this.messages = mergeById(this.messages, this.visible(result.messages));
    this.haveOldest = result.foundOldest;
    this.haveNewest = result.foundNewest;
    // With nothing unread the server anchors past the newest message, and
    // there is nothing to open at but the end.
    const anchored = this.messages.find(
      (message) => message.id >= result.anchor,
    );
    this.initialAnchorMessageId =
      this.initialAnchor === "first_unread" &&
      anchored &&
      !anchored.flags.includes("read")
        ? anchored.id
        : null;
    this.initialTargetMessageId =
      typeof this.initialAnchor === "number" ? (anchored?.id ?? null) : null;
    this.setStatus("idle");
  }

  fetchOlder(): Promise<void> {
    const anchor = this.oldestFetchedId;
    if (this.haveOldest || anchor === null) return Promise.resolve();
    const oldest = this.messages[0];
    return this.fetchMore("fetchingOlder", anchor, (result) => {
      const older = this.visible(result.messages);
      if (older.length > 0 && oldest) this.runStartIds.add(oldest.id);
      this.messages = mergeById(older, this.messages);
      this.haveOldest = result.foundOldest;
    });
  }

  fetchNewer(): Promise<void> {
    const anchor = this.newestFetchedId;
    if (this.haveNewest || anchor === null) return Promise.resolve();
    return this.fetchMore("fetchingNewer", anchor, (result) => {
      this.messages = mergeById(this.messages, this.visible(result.messages));
      this.haveNewest = result.foundNewest;
    });
  }

  private async fetchMore(
    status: "fetchingOlder" | "fetchingNewer",
    anchor: number,
    apply: (result: GetMessagesResult) => void,
  ): Promise<void> {
    if (this.status !== "idle") return;
    this.setStatus(status);
    let result: GetMessagesResult;
    try {
      result = await this.getMessages({
        narrow: this.narrow,
        anchor,
        includeAnchor: false,
        numBefore: status === "fetchingOlder" ? FETCH_BATCH_SIZE : 0,
        numAfter: status === "fetchingNewer" ? FETCH_BATCH_SIZE : 0,
      });
    } catch {
      if (this.disposed) return;
      this.setStatus("backoff");
      this.backoff ??= new BackoffMachine();
      await this.backoff.wait();
      if (!this.disposed) this.setStatus("idle");
      return;
    }
    if (this.disposed) return;
    this.backoff = null;
    this.take(result);
    apply(result);
    this.setStatus("idle");
  }

  private visible(messages: Message[]): Message[] {
    return messages.filter(this.isVisible);
  }

  private take(result: GetMessagesResult): void {
    const first = result.messages[0];
    const last = result.messages[result.messages.length - 1];
    if (!first || !last) return;
    this.oldestFetchedId = Math.min(this.oldestFetchedId ?? first.id, first.id);
    this.newestFetchedId = Math.max(this.newestFetchedId ?? last.id, last.id);
  }

  /** A message the event queue brought. */
  handleMessage(message: Message): void {
    if (!this.haveNewest) return;
    if (!narrowContainsMessage(this.narrow, message, this.selfUserId)) return;
    if (!this.isVisible(message)) return;
    this.messages = mergeById(this.messages, [message]);
    this.notify();
  }

  /**
   * https://zulip.com/api/get-events#update_message
   *
   * An edit replaces the message's content. A move changes where its
   * messages are, and those no longer in this narrow leave the list.
   * Messages moved *into* the narrow are not fetched: they show the next
   * time the list is opened.
   */
  handleUpdateMessage(event: ZulipEvent): void {
    const editedId = event.message_id;
    const movedIds = new Set(
      Array.isArray(event.message_ids) ? (event.message_ids as number[]) : [],
    );
    const newChannelId =
      typeof event.new_stream_id === "number" ? event.new_stream_id : null;
    const newTopic =
      typeof event.orig_subject === "string" &&
      typeof event.subject === "string"
        ? event.subject
        : null;
    const moves = newChannelId !== null || newTopic !== null;

    // A whole topic renamed or moved while it is open: say where it went,
    // so that the screen can follow it rather than be left empty.
    if (
      moves &&
      this.narrow.kind === "topic" &&
      event.propagate_mode === "change_all" &&
      event.stream_id === this.narrow.channelId &&
      typeof event.orig_subject === "string" &&
      topicKey(event.orig_subject) === topicKey(this.narrow.topic)
    ) {
      this.movedTo = topicNarrow(
        newChannelId ?? this.narrow.channelId,
        newTopic ?? this.narrow.topic,
      );
    }

    let changed = false;
    const next: Message[] = [];
    for (const message of this.messages) {
      let updated = message;
      if (
        message.id === editedId &&
        typeof event.rendered_content === "string"
      ) {
        updated = {
          ...updated,
          content: event.rendered_content,
          last_edit_timestamp:
            typeof event.edit_timestamp === "number"
              ? event.edit_timestamp
              : updated.last_edit_timestamp,
          // The edit may have added or removed a mention.
          flags: Array.isArray(event.flags)
            ? (event.flags as string[])
            : updated.flags,
        };
      }
      if (moves && movedIds.has(message.id) && message.type === "stream") {
        updated = {
          ...updated,
          stream_id: newChannelId ?? updated.stream_id,
          subject: newTopic ?? updated.subject,
        };
      }
      if (updated !== message) changed = true;
      if (
        updated !== message &&
        !(
          narrowContainsMessage(this.narrow, updated, this.selfUserId) &&
          this.isVisible(updated)
        )
      ) {
        continue;
      }
      next.push(updated);
    }
    if (!changed) return;
    this.messages = next;
    this.notify();
  }

  /** Replaces one message by what `change` makes of it, if it is here. */
  private updateMessage(
    messageId: number,
    change: (message: Message) => Message,
  ): void {
    const index = this.messages.findIndex(
      (message) => message.id === messageId,
    );
    if (index === -1) return;
    const updated = change(this.messages[index]);
    if (updated === this.messages[index]) return;
    this.messages = this.messages.map((message, at) =>
      at === index ? updated : message,
    );
    this.notify();
  }

  /** https://zulip.com/api/get-events#reaction-add (and -remove) */
  handleReaction(event: ZulipEvent): void {
    this.updateMessage(event.message_id as number, (message) => {
      const reactions = applyReactionEvent(message.reactions, event);
      return reactions === message.reactions
        ? message
        : { ...message, reactions };
    });
  }

  /** https://zulip.com/api/get-events#submessage */
  handleSubmessage(event: ZulipEvent): void {
    if (typeof event.content !== "string") return;
    const submessage: Submessage = {
      id: event.submessage_id as number,
      message_id: event.message_id as number,
      sender_id: event.sender_id as number,
      msg_type: event.msg_type as string,
      content: event.content,
    };
    this.updateMessage(submessage.message_id, (message) =>
      (message.submessages ?? []).some((other) => other.id === submessage.id)
        ? message
        : {
            ...message,
            submessages: [...(message.submessages ?? []), submessage],
          },
    );
  }

  /** https://zulip.com/api/get-events#delete_message */
  handleDeleteMessage(messageIds: number[]): void {
    const ids = new Set(messageIds);
    const next = this.messages.filter((message) => !ids.has(message.id));
    if (next.length === this.messages.length) return;
    this.messages = next;
    this.notify();
  }

  /**
   * https://zulip.com/api/get-events#update_message_flags-add (and -remove),
   * for the messages this list holds.
   */
  handleFlagsUpdate(args: {
    flag: string;
    op: "add" | "remove";
    messageIds: number[];
    all: boolean;
  }): void {
    const ids = new Set(args.messageIds);
    let changed = false;
    this.messages = this.messages.map((message) => {
      if (!args.all && !ids.has(message.id)) return message;
      const has = message.flags.includes(args.flag);
      if (has === (args.op === "add")) return message;
      changed = true;
      return {
        ...message,
        flags: has
          ? message.flags.filter((flag) => flag !== args.flag)
          : [...message.flags, args.flag],
      };
    });
    if (changed) this.notify();
  }
}

/** The two lists as one, by id ascending, a later copy of an id winning. */
const mergeById = (a: Message[], b: Message[]): Message[] => {
  const byId = new Map<number, Message>();
  for (const message of a) byId.set(message.id, message);
  for (const message of b) byId.set(message.id, message);
  return [...byId.values()].sort((x, y) => x.id - y.id);
};
