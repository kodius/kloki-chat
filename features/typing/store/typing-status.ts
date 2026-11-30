import { Notifier } from "../../../lib/store/notifier.ts";
import type { ZulipEvent } from "../../../lib/zulip/types.ts";
import {
  dmNarrow,
  topicNarrow,
  type SendableNarrow,
} from "../../messages/helpers/narrow.ts";

type Timers = {
  set: (callback: () => void, ms: number) => unknown;
  clear: (handle: unknown) => void;
};

const REAL_TIMERS: Timers = {
  set: (callback, ms) => setTimeout(callback, ms),
  clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

/**
 * Who is typing, by conversation, from the server's `typing` events.
 *
 * A "started" that isn't renewed is forgotten after `expiryMs`: the other
 * side renews it while it types, and may vanish without saying "stopped".
 */
export class TypingStatus extends Notifier {
  /** Conversation key → user id → the timer that will forget them. */
  private readonly typists = new Map<string, Map<number, unknown>>();
  private readonly selfUserId: number;
  private readonly expiryMs: number;
  private readonly timers: Timers;

  constructor(init: { selfUserId: number; expiryMs: number; timers?: Timers }) {
    super();
    this.selfUserId = init.selfUserId;
    this.expiryMs = init.expiryMs;
    this.timers = init.timers ?? REAL_TIMERS;
  }

  dispose(): void {
    for (const users of this.typists.values()) {
      for (const timer of users.values()) this.timers.clear(timer);
    }
    this.typists.clear();
  }

  /** The users typing in the conversation, the one who started first first. */
  typistsIn(narrowKey: string): number[] {
    return [...(this.typists.get(narrowKey)?.keys() ?? [])];
  }

  /** https://zulip.com/api/get-events#typing-start (and -stop) */
  handleTypingEvent(event: ZulipEvent): void {
    const sender = event.sender as { user_id?: number } | undefined;
    const userId = sender?.user_id;
    if (typeof userId !== "number" || userId === this.selfUserId) return;

    let narrow: SendableNarrow;
    if (event.message_type === "stream" || event.message_type === "channel") {
      if (typeof event.stream_id !== "number") return;
      narrow = topicNarrow(
        event.stream_id,
        typeof event.topic === "string" ? event.topic : "",
      );
    } else {
      const recipients = (event.recipients ?? []) as { user_id: number }[];
      narrow = dmNarrow(
        recipients.map((recipient) => recipient.user_id),
        this.selfUserId,
      );
    }

    if (event.op === "start") this.start(narrow.key, userId);
    else if (event.op === "stop") this.stop(narrow.key, userId);
  }

  private start(key: string, userId: number): void {
    let users = this.typists.get(key);
    if (!users) {
      users = new Map();
      this.typists.set(key, users);
    }
    const isNew = !users.has(userId);
    if (!isNew) this.timers.clear(users.get(userId));
    users.set(
      userId,
      this.timers.set(() => this.stop(key, userId), this.expiryMs),
    );
    if (isNew) this.notify();
  }

  private stop(key: string, userId: number): void {
    const users = this.typists.get(key);
    if (!users?.has(userId)) return;
    this.timers.clear(users.get(userId));
    users.delete(userId);
    if (users.size === 0) this.typists.delete(key);
    this.notify();
  }
}

/**
 * Tells the server while the user is typing somewhere, without telling it on
 * every key: "started" at the first key and again every `startedWaitMs`
 * while keys keep coming, "stopped" once none came for `stoppedWaitMs`, or
 * at once when the message is sent or the screen left.
 */
export class TypingNotifier {
  private current: SendableNarrow | null = null;
  private lastStartSentAt = 0;
  private idleTimer: unknown = null;
  private readonly send: (narrow: SendableNarrow, op: "start" | "stop") => void;
  private readonly startedWaitMs: number;
  private readonly stoppedWaitMs: number;
  private readonly timers: Timers;
  private readonly now: () => number;

  constructor(init: {
    send: (narrow: SendableNarrow, op: "start" | "stop") => void;
    startedWaitMs: number;
    stoppedWaitMs: number;
    timers?: Timers;
    now?: () => number;
  }) {
    this.send = init.send;
    this.startedWaitMs = init.startedWaitMs;
    this.stoppedWaitMs = init.stoppedWaitMs;
    this.timers = init.timers ?? REAL_TIMERS;
    this.now = init.now ?? Date.now;
  }

  dispose(): void {
    this.timers.clear(this.idleTimer);
    this.current = null;
  }

  /** A key was pressed in the compose box for `narrow`. */
  keystroke(narrow: SendableNarrow): void {
    if (this.current && this.current.key !== narrow.key)
      this.stoppedComposing();
    const due =
      this.current === null ||
      this.now() - this.lastStartSentAt >= this.startedWaitMs;
    this.current = narrow;
    if (due) {
      this.lastStartSentAt = this.now();
      this.send(narrow, "start");
    }
    this.timers.clear(this.idleTimer);
    this.idleTimer = this.timers.set(
      () => this.stoppedComposing(),
      this.stoppedWaitMs,
    );
  }

  /** The message was sent, the box emptied, or the screen left. */
  stoppedComposing(): void {
    this.timers.clear(this.idleTimer);
    this.idleTimer = null;
    if (!this.current) return;
    const narrow = this.current;
    this.current = null;
    this.send(narrow, "stop");
  }
}
