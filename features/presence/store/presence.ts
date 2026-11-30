import { Notifier } from "../../../lib/store/notifier.ts";

/** When a user was last active, and last seen at all (seconds since the epoch). */
export type UserPresence = { active_timestamp: number; idle_timestamp: number };

export type PresenceStatus = "active" | "idle" | "offline";

type Timers = {
  set: (callback: () => void, ms: number) => unknown;
  clear: (handle: unknown) => void;
};
const REAL_TIMERS: Timers = {
  set: (callback, ms) => setTimeout(callback, ms),
  clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

/**
 * Who is around.
 *
 * Kept by asking, not by events: every ping interval, while the app is in
 * front, the server is told this user is active and answers with everyone's
 * presence. That one request does both jobs, as in the other clients.
 */
export class Presence extends Notifier {
  private presences: Record<string, UserPresence>;
  private timer: unknown = null;
  private disposed = false;
  private readonly offlineThresholdSeconds: number;
  private readonly pingIntervalMs: number;
  private readonly ping: (
    newUserInput: boolean,
  ) => Promise<Record<string, UserPresence>>;
  private readonly isForeground: () => boolean;
  private readonly timers: Timers;

  constructor(init: {
    initial: Record<string, UserPresence> | undefined;
    offlineThresholdSeconds: number;
    pingIntervalMs: number;
    /** Tells the server this user is active; resolves with all presences. */
    ping: (newUserInput: boolean) => Promise<Record<string, UserPresence>>;
    isForeground: () => boolean;
    timers?: Timers;
  }) {
    super();
    this.presences = init.initial ?? {};
    this.offlineThresholdSeconds = init.offlineThresholdSeconds;
    this.pingIntervalMs = init.pingIntervalMs;
    this.ping = init.ping;
    this.isForeground = init.isForeground;
    this.timers = init.timers ?? REAL_TIMERS;
  }

  /** Pings now, and again every interval for as long as the store lives. */
  start(): void {
    void this.tick(true);
  }

  /** The app came to the front: say so at once. */
  wake(): void {
    if (this.disposed) return;
    this.timers.clear(this.timer);
    void this.tick(true);
  }

  dispose(): void {
    this.disposed = true;
    this.timers.clear(this.timer);
  }

  private async tick(newUserInput: boolean): Promise<void> {
    if (this.disposed) return;
    if (this.isForeground()) {
      try {
        const presences = await this.ping(newUserInput);
        if (this.disposed) return;
        this.presences = presences;
        this.notify();
      } catch {
        // The next one may get through.
      }
    }
    if (this.disposed) return;
    this.timer = this.timers.set(
      () => void this.tick(false),
      this.pingIntervalMs,
    );
  }

  statusOf(userId: number, nowMs: number = Date.now()): PresenceStatus {
    const presence = this.presences[userId];
    if (!presence) return "offline";
    const now = nowMs / 1000;
    if (now - presence.active_timestamp <= this.offlineThresholdSeconds) {
      return "active";
    }
    if (now - presence.idle_timestamp <= this.offlineThresholdSeconds) {
      return "idle";
    }
    return "offline";
  }

  /** Seconds since the epoch; null when the user was never seen. */
  lastActive(userId: number): number | null {
    return this.presences[userId]?.active_timestamp ?? null;
  }
}
