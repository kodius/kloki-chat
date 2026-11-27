type Options = {
  firstBoundMs?: number;
  maxBoundMs?: number;
  random?: () => number;
};

/**
 * Sleeps for increasing durations, for network backoff.
 *
 * Make one before a retry loop and call `wait` in each iteration; don't reuse
 * it after the loop.
 *
 * The upper bound grows exponentially from `firstBoundMs` to `maxBoundMs`
 * (in seconds, by default: 0.1, 0.2, 0.4, … 6.4, 10, 10, …), and the actual
 * wait is random on the whole interval from zero up to the bound. Jitter that
 * wide is what smooths out bursts of clients retrying together.
 */
export class BackoffMachine {
  private bound: number;
  private readonly maxBound: number;
  private readonly random: () => number;
  private count = 0;

  constructor(options: Options = {}) {
    this.bound = options.firstBoundMs ?? 100;
    this.maxBound = options.maxBoundMs ?? 10_000;
    this.random = options.random ?? Math.random;
  }

  get waitsCompleted(): number {
    return this.count;
  }

  /**
   * Resolves after the backoff time, or as soon as `signal` aborts. An aborted
   * wait still counts, and the next one grows as usual.
   */
  wait(signal?: AbortSignal): Promise<void> {
    const duration = Math.max(1, this.bound * this.random());
    this.bound = Math.min(this.maxBound, this.bound * 2);
    return new Promise((resolve) => {
      const finish = () => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", finish);
        this.count++;
        resolve();
      };
      const timer = setTimeout(finish, duration);
      if (signal?.aborted) finish();
      else signal?.addEventListener("abort", finish);
    });
  }
}
