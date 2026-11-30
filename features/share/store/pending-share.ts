import type { SharedContent } from "@/features/share/helpers/share-content";
import { Notifier } from "@/lib/store/notifier";

/**
 * What another app shared, kept from when it arrives until it is sent or
 * given up: the screens that pick where it goes read it from here.
 */
class PendingShare extends Notifier {
  content: SharedContent | null = null;

  set(content: SharedContent | null): void {
    this.content = content;
    this.notify();
  }
}

export const pendingShare = new PendingShare();
