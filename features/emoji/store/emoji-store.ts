import { Notifier } from "../../../lib/store/notifier.ts";
import type {
  InitialSnapshot,
  RealmEmoji,
  ZulipEvent,
} from "../../../lib/zulip/types.ts";
import {
  buildEmojiCandidates,
  type EmojiCandidate,
} from "../../autocomplete/model/emoji-results.ts";

const ZULIP_EXTRA_URL =
  "/static/generated/emoji/images/emoji/unicode/zulip.png";

/**
 * The emoji that can be named or reacted with: the realm's own, from the
 * snapshot and its events, and Unicode's with the names the server gives
 * them, fetched once from the server when first asked for.
 */
export class EmojiStore extends Notifier {
  private realmEmoji: Record<string, RealmEmoji>;
  private codeToNames: Record<string, string[]> | null = null;
  private cached: EmojiCandidate[] | null = null;
  private fetching = false;
  private disposed = false;
  private readonly fetchData: () => Promise<Record<string, string[]>>;

  constructor(init: {
    snapshot: Pick<InitialSnapshot, "realm_emoji">;
    /** Fetches the server's Unicode emoji data: code → names. */
    fetchData: () => Promise<Record<string, string[]>>;
  }) {
    super();
    this.realmEmoji = init.snapshot.realm_emoji ?? {};
    this.fetchData = init.fetchData;
  }

  dispose(): void {
    this.disposed = true;
  }

  /**
   * Every emoji, in the order to offer them. Before the Unicode data has
   * come (see `ensureLoaded`) only the realm's own.
   */
  candidates(): EmojiCandidate[] {
    this.cached ??= buildEmojiCandidates({
      codeToNames: this.codeToNames,
      realmEmoji: Object.values(this.realmEmoji)
        .filter((emoji) => !emoji.deactivated)
        .map((emoji) => ({
          id: emoji.id,
          name: emoji.name,
          url: emoji.source_url,
        })),
      zulipExtraUrl: ZULIP_EXTRA_URL,
    });
    return this.cached;
  }

  /** The picture of one of the realm's emoji, or of `:zulip:`; null if unknown. */
  imageUrl(code: string): string | null {
    if (code === "zulip") return ZULIP_EXTRA_URL;
    return this.realmEmoji[code]?.source_url ?? null;
  }

  /** Starts the one fetch of the Unicode data; a failed one is tried again. */
  ensureLoaded(): void {
    if (this.codeToNames || this.fetching) return;
    this.fetching = true;
    this.fetchData()
      .then((codeToNames) => {
        if (this.disposed) return;
        this.codeToNames = codeToNames;
        this.cached = null;
        this.notify();
      })
      .catch(() => {})
      .finally(() => {
        this.fetching = false;
      });
  }

  /** https://zulip.com/api/get-events#realm_emoji-update */
  handleRealmEmojiEvent(event: ZulipEvent): void {
    if (event.op !== "update" || typeof event.realm_emoji !== "object") return;
    this.realmEmoji = (event.realm_emoji ?? {}) as Record<string, RealmEmoji>;
    this.cached = null;
    this.notify();
  }
}
