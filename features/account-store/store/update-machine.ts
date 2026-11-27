import { BackoffMachine } from "../../../lib/backoff.ts";
import { Notifier } from "../../../lib/store/notifier.ts";
import { isApiError } from "../../../lib/zulip/api-error.ts";
import type { InitialSnapshot, ZulipEvent } from "../../../lib/zulip/types.ts";
import type { PerAccountStore } from "./per-account-store.ts";

/** The two requests the machine makes, so a test can stand in for the server. */
export type EventQueueApi = {
  registerQueue: () => Promise<InitialSnapshot>;
  getEvents: (args: {
    queueId: string;
    lastEventId: number;
    dontBlock?: boolean;
    timeoutMs?: number;
    signal?: AbortSignal;
  }) => Promise<ZulipEvent[]>;
};

export type UpdateMachineState =
  /** The first snapshot hasn't arrived yet. */
  | { status: "loading" }
  /**
   * `recovering` is true while the event stream is broken and being mended:
   * the store is still shown, but may be behind.
   */
  | { status: "ready"; store: PerAccountStore; recovering: boolean }
  /** The server no longer accepts the API key. The account has to go. */
  | { status: "unauthorized" };

type Deps = {
  api: EventQueueApi;
  createStore: (snapshot: InitialSnapshot) => PerAccountStore;
  /** For errors that are a bug on one side, not the network being itself. */
  reportError?: (error: unknown, context: Record<string, unknown>) => void;
  /** For tests. */
  random?: () => number;
};

type PollOutcome = "disposed" | "queue-lost" | "unexpected";

/**
 * Unexpected failures back off on a clock shared by every machine and every
 * reload, since whatever caused one may well cause the next.
 */
let unexpectedErrorBackoff: BackoffMachine | null = null;

/**
 * Keeps one account's store alive: gets the initial snapshot, builds the
 * store, then long-polls the event queue and feeds each event to the store,
 * for as long as the account is signed in.
 *
 * Failures, by what is done about them:
 * - The network or the server being down: retry, with backoff.
 * - The queue gone (normal after some ten minutes offline) or anything
 *   unexpected: throw the store away and start over from a new snapshot.
 *   The old store stays on show, marked `recovering`, until the new one is in.
 * - The API key refused: stop, as `unauthorized`.
 */
export class UpdateMachine extends Notifier {
  state: UpdateMachineState = { status: "loading" };

  private readonly deps: Deps;
  private disposed = false;
  private started = false;
  /** Aborted to cut short a backoff wait. */
  private wakeController = new AbortController();

  constructor(deps: Deps) {
    super();
    this.deps = deps;
  }

  start(): void {
    if (this.started) return;
    this.started = true;
    void this.run();
  }

  dispose(): void {
    this.disposed = true;
    this.wakeController.abort();
    if (this.state.status === "ready") this.state.store.dispose();
  }

  /**
   * The app came back to the foreground: if a retry is being waited out, make
   * it now. A poll in flight is left alone; it may be perfectly healthy.
   */
  wake(): void {
    const previous = this.wakeController;
    this.wakeController = new AbortController();
    previous.abort();
  }

  private setState(state: UpdateMachineState): void {
    this.state = state;
    this.notify();
  }

  private setRecovering(recovering: boolean): void {
    if (this.state.status !== "ready") return;
    if (this.state.recovering === recovering) return;
    this.setState({ ...this.state, recovering });
  }

  private report(error: unknown, stage: string): void {
    this.deps.reportError?.(error, { stage });
  }

  private backoff(maxBoundMs?: number): BackoffMachine {
    return new BackoffMachine({ maxBoundMs, random: this.deps.random });
  }

  private async run(): Promise<void> {
    while (!this.disposed) {
      const snapshot = await this.registerWithRetry();
      if (!snapshot) return;

      const previous = this.state.status === "ready" ? this.state.store : null;
      const store = this.deps.createStore(snapshot);
      this.setState({ status: "ready", store, recovering: false });
      previous?.dispose();

      const outcome = await this.poll(store);
      if (outcome === "disposed") return;
      this.setRecovering(true);
      if (outcome === "unexpected") {
        unexpectedErrorBackoff ??= this.backoff(60_000);
        await unexpectedErrorBackoff.wait();
      }
    }
  }

  /** Null when the machine was disposed or the key was refused. */
  private async registerWithRetry(): Promise<InitialSnapshot | null> {
    let backoff: BackoffMachine | null = null;
    while (true) {
      try {
        const snapshot = await this.deps.api.registerQueue();
        return this.disposed ? null : snapshot;
      } catch (error) {
        if (this.disposed) return null;
        if (isApiError(error) && error.httpStatus === 401) {
          this.setState({ status: "unauthorized" });
          return null;
        }
        // A failed connection is routine while the device is asleep or
        // offline. Everything else is worth knowing about.
        if (!(isApiError(error) && error.connectionFailed)) {
          this.report(error, "register");
        }
        backoff ??= this.backoff();
        await backoff.wait(this.wakeController.signal);
        if (this.disposed) return null;
      }
    }
  }

  private async poll(store: PerAccountStore): Promise<PollOutcome> {
    let backoff: BackoffMachine | null = null;
    let recovering = false;
    while (true) {
      let events: ZulipEvent[];
      try {
        events = await this.deps.api.getEvents({
          queueId: store.queueId,
          lastEventId: store.lastEventId,
          // After a failure, ask for an immediate answer, so that "it works
          // again" doesn't wait up to a minute for the next heartbeat.
          dontBlock: recovering ? true : undefined,
          timeoutMs: store.longpollTimeoutMs,
        });
        if (this.disposed) return "disposed";
      } catch (error) {
        if (this.disposed) return "disposed";
        recovering = true;
        this.setRecovering(true);

        if (!isApiError(error)) {
          this.report(error, "poll");
          return "unexpected";
        }
        if (error.kind === "zulip" && error.code === "BAD_EVENT_QUEUE_ID") {
          return "queue-lost";
        }
        const transient =
          error.kind === "network" ||
          error.kind === "server" ||
          error.httpStatus === 429 ||
          error.code === "RATE_LIMIT_HIT";
        if (!transient) {
          // A 4xx nobody expected, or a malformed answer. Starting over is
          // also what finds out whether the key was revoked (a 401 there).
          if (error.httpStatus !== 401) this.report(error, "poll");
          return "unexpected";
        }
        if (!error.connectionFailed) this.report(error, "poll");

        backoff ??= this.backoff();
        // Only a failed connection is worth retrying early on a wake: the
        // network coming back fixes that, and nothing else.
        await backoff.wait(
          error.connectionFailed ? this.wakeController.signal : undefined,
        );
        if (this.disposed) return "disposed";
        continue;
      }

      // One success resets the backoff, so the next failure retries promptly.
      backoff = null;
      recovering = false;
      this.setRecovering(false);

      for (const event of events) {
        try {
          store.handleEvent(event);
        } catch (error) {
          // The store may be half-updated now; only a fresh one is safe.
          this.deps.reportError?.(error, {
            stage: "handle-event",
            eventType: event.type,
            eventOp: event.op,
          });
          return "unexpected";
        }
      }
    }
  }
}

/** For tests: the shared backoff must not leak from one into the next. */
export const resetUnexpectedErrorBackoffForTests = (): void => {
  unexpectedErrorBackoff = null;
};
