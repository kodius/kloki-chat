import type { Message, ZulipEvent } from "../../../lib/zulip/types.ts";
import type { Narrow, SendableNarrow } from "../helpers/narrow.ts";
import {
  MessageListView,
  type GetMessagesArgs,
  type GetMessagesResult,
} from "./message-list-view.ts";
import type { Outbox } from "./outbox.ts";
import { ReadMarker } from "./read-marker.ts";

export type MessagesApi = {
  getMessages: (args: GetMessagesArgs) => Promise<GetMessagesResult>;
  sendMessage: (args: {
    narrow: SendableNarrow;
    content: string;
    queueId: string;
    localId: string;
  }) => Promise<void>;
  markMessagesRead: (messageIds: number[]) => Promise<void>;
};

/**
 * The account's messages: the open message lists, and sending.
 *
 * Each screen showing messages opens a `MessageListView` here and disposes it
 * when it closes; a message event is handed to every open one.
 */
export class MessageStore {
  readonly outbox: Outbox;
  /** Reports of messages seen go here; see `ReadMarker`. */
  readonly readMarker: ReadMarker;
  private readonly api: MessagesApi;
  private readonly selfUserId: number;
  private readonly queueId: string;
  private readonly isVisible?: (narrow: Narrow, message: Message) => boolean;
  private readonly views = new Set<MessageListView>();

  constructor(init: {
    api: MessagesApi;
    outbox: Outbox;
    selfUserId: number;
    queueId: string;
    isVisible?: (narrow: Narrow, message: Message) => boolean;
  }) {
    this.isVisible = init.isVisible;
    this.api = init.api;
    this.outbox = init.outbox;
    this.selfUserId = init.selfUserId;
    this.queueId = init.queueId;
    this.readMarker = new ReadMarker((ids) => this.api.markMessagesRead(ids));
  }

  openView(narrow: Narrow): MessageListView {
    const view = new MessageListView({
      narrow,
      selfUserId: this.selfUserId,
      getMessages: (args) => this.api.getMessages(args),
      isVisible: (message) => this.isVisible?.(narrow, message) ?? true,
    });
    this.views.add(view);
    return view;
  }

  closeView(view: MessageListView): void {
    view.dispose();
    this.views.delete(view);
  }

  /** Every open view is dead with its store. */
  dispose(): void {
    for (const view of this.views) view.dispose();
    this.views.clear();
    this.readMarker.dispose();
  }

  /** https://zulip.com/api/get-events#update_message_flags-add */
  handleUpdateMessageFlagsEvent(event: ZulipEvent): void {
    if (typeof event.flag !== "string") return;
    if (event.op !== "add" && event.op !== "remove") return;
    const update = {
      flag: event.flag,
      op: event.op as "add" | "remove",
      messageIds: Array.isArray(event.messages)
        ? (event.messages as number[])
        : [],
      all: event.all === true,
    };
    for (const view of this.views) view.handleFlagsUpdate(update);
  }

  /** https://zulip.com/api/get-events#message */
  handleMessageEvent(event: ZulipEvent): Message | null {
    const raw = event.message as Message | undefined;
    if (!raw || typeof raw.id !== "number") return null;
    // In an event the flags are beside the message, not in it.
    const message: Message = {
      ...raw,
      flags: Array.isArray(event.flags)
        ? (event.flags as string[])
        : (raw.flags ?? []),
    };
    if (
      typeof event.local_message_id === "string" &&
      message.sender_id === this.selfUserId
    ) {
      this.outbox.remove(event.local_message_id);
    }
    for (const view of this.views) view.handleMessage(message);
    return message;
  }

  /**
   * Sends a message, showing it at once in its conversation. A failure leaves
   * it there as failed, for `retry`.
   */
  async sendMessage(
    narrow: SendableNarrow,
    content: string,
    now: number = Date.now(),
  ): Promise<void> {
    const localId = this.outbox.nextLocalId(now);
    this.outbox.add({
      localId,
      narrow,
      content,
      createdAt: now,
      state: "sending",
    });
    await this.send(localId, narrow, content);
  }

  async retry(localId: string): Promise<void> {
    const message = this.outbox.messages.find(
      (other) => other.localId === localId,
    );
    if (!message || message.state !== "failed") return;
    this.outbox.setState(localId, "sending");
    await this.send(localId, message.narrow, message.content);
  }

  private async send(
    localId: string,
    narrow: SendableNarrow,
    content: string,
  ): Promise<void> {
    try {
      await this.api.sendMessage({
        narrow,
        content,
        queueId: this.queueId,
        localId,
      });
    } catch {
      this.outbox.setState(localId, "failed");
      return;
    }
    // The event may have come first and taken it already.
    if (this.outbox.messages.some((message) => message.localId === localId)) {
      this.outbox.setState(localId, "sent");
    }
  }
}
