/** How long seen messages are gathered before one request marks them read. */
const FLUSH_DELAY_MS = 500;

/**
 * Marks messages as read as they are seen, a batch at a time.
 *
 * The screen reports what scrolled into view (`seen`); a moment later one
 * request covers everything reported since. A message is sent once: after a
 * failure its batch goes back in the queue, to go out with the next.
 */
export class ReadMarker {
  private readonly markRead: (messageIds: number[]) => Promise<void>;
  private readonly pending = new Set<number>();
  private readonly done = new Set<number>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;

  constructor(markRead: (messageIds: number[]) => Promise<void>) {
    this.markRead = markRead;
  }

  seen(messageIds: number[]): void {
    if (this.disposed) return;
    for (const id of messageIds) {
      if (!this.done.has(id)) this.pending.add(id);
    }
    if (this.pending.size > 0 && this.timer === null) {
      this.timer = setTimeout(() => void this.flush(), FLUSH_DELAY_MS);
    }
  }

  /** Sends what is pending now; also on leaving the screen. */
  async flush(): Promise<void> {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    if (this.pending.size === 0) return;
    const batch = [...this.pending].sort((a, b) => a - b);
    this.pending.clear();
    for (const id of batch) this.done.add(id);
    try {
      await this.markRead(batch);
    } catch {
      for (const id of batch) {
        this.done.delete(id);
        if (!this.disposed) this.pending.add(id);
      }
    }
  }

  dispose(): void {
    void this.flush();
    this.disposed = true;
  }
}
