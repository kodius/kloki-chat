import { BackoffMachine } from "../../../lib/backoff.ts";
import { Notifier } from "../../../lib/store/notifier.ts";
import type { Message } from "../../../lib/zulip/types.ts";
import { narrowContainsMessage, type Narrow } from "../helpers/narrow.ts";

export const FETCH_BATCH_SIZE = 100;

export type GetMessagesArgs = {
  narrow: Narrow;
  anchor: "newest" | number;
  includeAnchor: boolean;
  numBefore: number;
  numAfter: number;
};

export type GetMessagesResult = {
  messages: Message[];
  foundOldest: boolean;
  foundNewest: boolean;
};

/**
 * - `unstarted`, `fetchingInitial`: nothing to show yet.
 * - `idle`: ready to fetch more.
 * - `fetchingOlder`: a fetch of older messages is out.
 * - `backoff`: a fetch failed; wait before the next.
 * - `failed`: the first fetch failed; `retry` starts over.
 */
export type FetchStatus =
  | "unstarted"
  | "fetchingInitial"
  | "idle"
  | "fetchingOlder"
  | "backoff"
  | "failed";

/**
 * The messages of one narrow, oldest first, as far back as fetched.
 *
 * Starts from the newest and fetches older ones on demand (`fetchOlder`).
 * New messages arrive through the store's events (`handleMessage`), and are
 * added only once the newest end has been fetched, so the list never has a
 * gap in it.
 */
export class MessageListView extends Notifier {
  readonly narrow: Narrow;
  messages: Message[] = [];
  status: FetchStatus = "unstarted";
  haveOldest = false;
  haveNewest = false;

  private readonly getMessages: (
    args: GetMessagesArgs,
  ) => Promise<GetMessagesResult>;
  private readonly selfUserId: number;
  private disposed = false;
  private backoff: BackoffMachine | null = null;

  constructor(init: {
    narrow: Narrow;
    selfUserId: number;
    getMessages: (args: GetMessagesArgs) => Promise<GetMessagesResult>;
  }) {
    super();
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
        anchor: "newest",
        includeAnchor: true,
        numBefore: FETCH_BATCH_SIZE,
        numAfter: 0,
      });
    } catch {
      if (!this.disposed) this.setStatus("failed");
      return;
    }
    if (this.disposed) return;
    this.messages = mergeById(this.messages, result.messages);
    this.haveOldest = result.foundOldest;
    this.haveNewest = result.foundNewest;
    this.setStatus("idle");
  }

  async fetchOlder(): Promise<void> {
    if (this.status !== "idle" || this.haveOldest) return;
    const oldest = this.messages[0];
    if (!oldest) return;
    this.setStatus("fetchingOlder");
    let result: GetMessagesResult;
    try {
      result = await this.getMessages({
        narrow: this.narrow,
        anchor: oldest.id,
        includeAnchor: false,
        numBefore: FETCH_BATCH_SIZE,
        numAfter: 0,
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
    this.messages = mergeById(result.messages, this.messages);
    this.haveOldest = result.foundOldest;
    this.setStatus("idle");
  }

  /** A message the event queue brought. */
  handleMessage(message: Message): void {
    if (!this.haveNewest) return;
    if (!narrowContainsMessage(this.narrow, message, this.selfUserId)) return;
    this.messages = mergeById(this.messages, [message]);
    this.notify();
  }
}

/** The two lists as one, by id ascending, a later copy of an id winning. */
const mergeById = (a: Message[], b: Message[]): Message[] => {
  const byId = new Map<number, Message>();
  for (const message of a) byId.set(message.id, message);
  for (const message of b) byId.set(message.id, message);
  return [...byId.values()].sort((x, y) => x.id - y.id);
};
