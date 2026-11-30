import { Notifier } from "@/lib/store/notifier";

export type ComposeRequest =
  /** Take the message up for editing. */
  | { kind: "edit"; narrowKey: string; messageId: number }
  /** Add text to what is being written. */
  | { kind: "insert"; narrowKey: string; text: string };

/**
 * How a screen opened over a conversation (the sheet of a message's
 * actions) asks that conversation's compose box to do something. The
 * conversation takes what is addressed to its narrow.
 */
class ComposeRequests extends Notifier {
  private pending: ComposeRequest[] = [];

  post(request: ComposeRequest): void {
    this.pending.push(request);
    this.notify();
  }

  /** The requests for the narrow, each given once. */
  take(narrowKey: string): ComposeRequest[] {
    const mine = this.pending.filter(
      (request) => request.narrowKey === narrowKey,
    );
    if (mine.length > 0) {
      this.pending = this.pending.filter(
        (request) => request.narrowKey !== narrowKey,
      );
    }
    return mine;
  }
}

export const composeRequests = new ComposeRequests();
