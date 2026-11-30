import { Notifier } from "../../../lib/store/notifier.ts";
import {
  narrowContains,
  type Narrow,
  type SendableNarrow,
} from "../helpers/narrow.ts";

/**
 * - `sending`: the request is out.
 * - `sent`: the server took it; the message event hasn't come yet.
 * - `failed`: the request failed. Shown with a retry.
 */
export type OutboxState = "sending" | "sent" | "failed";

export type OutboxMessage = {
  localId: string;
  narrow: SendableNarrow;
  content: string;
  /** Milliseconds since the epoch. */
  createdAt: number;
  state: OutboxState;
};

/**
 * Messages the user sent that the event queue hasn't brought back yet.
 *
 * One per account, outliving the account's stores: when the event queue is
 * lost and the store replaced, a failed message must still be there to retry,
 * with what the user wrote.
 */
export class Outbox extends Notifier {
  messages: OutboxMessage[] = [];
  private lastId = 0;

  /** Unique for the app's run, and increasing. */
  nextLocalId(now: number): string {
    this.lastId = Math.max(this.lastId + 1, now);
    return String(this.lastId);
  }

  add(message: OutboxMessage): void {
    this.messages = [...this.messages, message];
    this.notify();
  }

  setState(localId: string, state: OutboxState): void {
    this.messages = this.messages.map((message) =>
      message.localId === localId ? { ...message, state } : message,
    );
    this.notify();
  }

  /** The event for it came: the real message takes over. */
  remove(localId: string): boolean {
    const before = this.messages.length;
    this.messages = this.messages.filter(
      (message) => message.localId !== localId,
    );
    if (this.messages.length === before) return false;
    this.notify();
    return true;
  }

  /**
   * A new store starts from a fresh snapshot and fetches its messages anew,
   * the sent ones among them: only what still has to be sent stays.
   */
  dropSent(): void {
    if (!this.messages.some((message) => message.state === "sent")) return;
    this.messages = this.messages.filter((message) => message.state !== "sent");
    this.notify();
  }

  forNarrow(narrow: Narrow): OutboxMessage[] {
    return this.messages.filter((message) =>
      narrowContains(narrow, message.narrow),
    );
  }
}
