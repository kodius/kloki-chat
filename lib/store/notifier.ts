/**
 * State that tells its listeners when it changed.
 *
 * The base of every store in the app. A store keeps plain mutable fields and
 * calls `notify()` after changing them; `version` counts those calls, which is
 * all React needs to know that a re-read is due (see `useWatch`). Nothing has
 * to be copied to make a change visible, so a store holding ten thousand users
 * can apply an event to one of them in place.
 */
export class Notifier {
  private readonly listeners = new Set<() => void>();
  private currentVersion = 0;

  get version(): number {
    return this.currentVersion;
  }

  // An arrow, so it can be handed to `useSyncExternalStore` as it is.
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  protected notify(): void {
    this.currentVersion++;
    for (const listener of [...this.listeners]) listener();
  }
}
