import { Notifier } from "../../../lib/store/notifier.ts";
import type {
  ChannelTopic,
  Message,
  ZulipEvent,
} from "../../../lib/zulip/types.ts";
import { topicKey } from "../../messages/helpers/narrow.ts";

export type TopicEntry = { name: string; maxId: number };

/**
 * The topics of the channels the user has looked into, latest first.
 *
 * A channel's topics are fetched the first time they are asked for and then
 * kept current by the message events. `maxId` may name a message that has
 * since been deleted or moved away: only the order is taken from it.
 */
export class Topics extends Notifier {
  /** Channel id → topic key → topic. */
  private readonly byChannel = new Map<number, Map<string, TopicEntry>>();
  private readonly sorted = new Map<number, TopicEntry[]>();
  private readonly fetching = new Map<number, Promise<void>>();
  private readonly getTopics: (channelId: number) => Promise<ChannelTopic[]>;
  private disposed = false;

  constructor(getTopics: (channelId: number) => Promise<ChannelTopic[]>) {
    super();
    this.getTopics = getTopics;
  }

  dispose(): void {
    this.disposed = true;
  }

  /** Null until fetched; see `fetch`. */
  channelTopics(channelId: number): TopicEntry[] | null {
    const topics = this.byChannel.get(channelId);
    if (!topics) return null;
    let sorted = this.sorted.get(channelId);
    if (!sorted) {
      sorted = [...topics.values()].sort((a, b) => b.maxId - a.maxId);
      this.sorted.set(channelId, sorted);
    }
    return sorted;
  }

  /**
   * Fetches the channel's topics unless they are here already. Calls made
   * while a fetch is out share it. Rejects when the fetch fails.
   */
  fetch(channelId: number): Promise<void> {
    if (this.byChannel.has(channelId)) return Promise.resolve();
    let fetching = this.fetching.get(channelId);
    if (!fetching) {
      fetching = this.getTopics(channelId)
        .then((topics) => {
          if (this.disposed) return;
          const map = new Map<string, TopicEntry>();
          for (const topic of topics) {
            map.set(topicKey(topic.name), {
              name: topic.name,
              maxId: topic.max_id,
            });
          }
          this.byChannel.set(channelId, map);
          this.sorted.delete(channelId);
          this.notify();
        })
        .finally(() => this.fetching.delete(channelId));
      this.fetching.set(channelId, fetching);
    }
    return fetching;
  }

  /** https://zulip.com/api/get-events#message */
  handleMessage(message: Message): void {
    if (message.type !== "stream" || typeof message.stream_id !== "number") {
      return;
    }
    this.raise(message.stream_id, message.subject, message.id);
  }

  /**
   * https://zulip.com/api/get-events#update_message, for a move: the new
   * topic gets the moved messages. The old one stays listed, as it can't be
   * known from here whether anything is left in it.
   */
  handleUpdateMessageEvent(event: ZulipEvent): void {
    if (typeof event.stream_id !== "number") return;
    if (typeof event.orig_subject !== "string") return;
    const channelId =
      typeof event.new_stream_id === "number"
        ? event.new_stream_id
        : event.stream_id;
    const topic =
      typeof event.subject === "string" ? event.subject : event.orig_subject;
    const ids = Array.isArray(event.message_ids)
      ? (event.message_ids as number[])
      : [];
    if (ids.length === 0) return;
    this.raise(channelId, topic, Math.max(...ids));
  }

  private raise(channelId: number, topic: string, messageId: number): void {
    // Not fetched yet: the fetch will bring it all.
    const topics = this.byChannel.get(channelId);
    if (!topics) return;
    const existing = topics.get(topicKey(topic));
    if (existing && existing.maxId >= messageId) return;
    topics.set(topicKey(topic), { name: topic, maxId: messageId });
    this.sorted.delete(channelId);
    this.notify();
  }
}
