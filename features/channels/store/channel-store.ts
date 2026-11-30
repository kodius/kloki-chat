import {
  TOPIC_VISIBILITY,
  type InitialSnapshot,
  type Subscription,
  type ZulipEvent,
  type ZulipStream,
} from "../../../lib/zulip/types.ts";
import { topicKey } from "../../messages/helpers/narrow.ts";

const VALID_POLICIES: ReadonlySet<number> = new Set(
  Object.values(TOPIC_VISIBILITY),
);

/** The subscription fields a `subscription` `update` event may change. */
const SUBSCRIPTION_PROPERTIES = {
  color: "string",
  is_muted: "boolean",
  pin_to_top: "boolean",
} as const;

const STREAM_PROPERTIES = {
  name: "string",
  description: "string",
  invite_only: "boolean",
  is_web_public: "boolean",
  is_archived: "boolean",
} as const;

export const compareChannelsByName = (
  a: Pick<ZulipStream, "name">,
  b: Pick<ZulipStream, "name">,
): number => a.name.toLowerCase().localeCompare(b.name.toLowerCase());

/**
 * The realm's channels, the self user's subscriptions to them, and how the
 * user has set each topic to show (muted, unmuted, followed).
 *
 * A subscribed channel's entry in `streams` is its `Subscription`.
 */
export class ChannelStore {
  readonly streams = new Map<number, ZulipStream>();
  readonly subscriptions = new Map<number, Subscription>();
  /** Channel id → topic key → policy; only policies other than `none`. */
  private readonly topicVisibility = new Map<number, Map<string, number>>();

  constructor(
    snapshot: Pick<
      InitialSnapshot,
      | "subscriptions"
      | "streams"
      | "unsubscribed"
      | "never_subscribed"
      | "user_topics"
    >,
  ) {
    for (const stream of [
      ...(snapshot.streams ?? []),
      ...snapshot.never_subscribed,
      ...snapshot.unsubscribed.map(asStream),
    ]) {
      this.streams.set(stream.stream_id, stream);
    }
    for (const subscription of snapshot.subscriptions) {
      this.streams.set(subscription.stream_id, subscription);
      this.subscriptions.set(subscription.stream_id, subscription);
    }
    for (const item of snapshot.user_topics) {
      this.setTopicVisibility(
        item.stream_id,
        item.topic_name,
        item.visibility_policy,
      );
    }
  }

  topicVisibilityPolicy(channelId: number, topic: string): number {
    return (
      this.topicVisibility.get(channelId)?.get(topicKey(topic)) ??
      TOPIC_VISIBILITY.none
    );
  }

  /**
   * Whether the topic shows in a view of its own channel: all but muted ones.
   */
  isTopicVisibleInChannel(channelId: number, topic: string): boolean {
    return (
      this.topicVisibilityPolicy(channelId, topic) !== TOPIC_VISIBILITY.muted
    );
  }

  /**
   * Whether the topic shows in a view across channels, where a muted channel
   * shows only the topics the user unmuted or follows in it.
   */
  isTopicVisible(channelId: number, topic: string): boolean {
    switch (this.topicVisibilityPolicy(channelId, topic)) {
      case TOPIC_VISIBILITY.muted:
        return false;
      case TOPIC_VISIBILITY.unmuted:
      case TOPIC_VISIBILITY.followed:
        return true;
      default:
        // Not subscribed counts as muted.
        return this.subscriptions.get(channelId)?.is_muted === false;
    }
  }

  /** https://zulip.com/api/get-events#stream-create (and -delete, -update) */
  handleStreamEvent(event: ZulipEvent): void {
    if (event.op === "create") {
      for (const stream of (event.streams ?? []) as ZulipStream[]) {
        // If subscribed, a `subscription` event follows with the rest.
        if (!this.streams.has(stream.stream_id)) {
          this.streams.set(stream.stream_id, stream);
        }
      }
    } else if (event.op === "delete") {
      const ids = Array.isArray(event.stream_ids)
        ? (event.stream_ids as number[])
        : ((event.streams ?? []) as ZulipStream[]).map(
            (stream) => stream.stream_id,
          );
      for (const id of ids) {
        this.streams.delete(id);
        this.subscriptions.delete(id);
      }
    } else if (event.op === "update") {
      const property = event.property as keyof typeof STREAM_PROPERTIES;
      const type = STREAM_PROPERTIES[property];
      if (!type || typeof event.value !== type) return;
      this.replace(event.stream_id as number, { [property]: event.value });
    }
  }

  /** https://zulip.com/api/get-events#subscription-add (-remove, -update) */
  handleSubscriptionEvent(event: ZulipEvent): void {
    if (event.op === "add") {
      for (const subscription of (event.subscriptions ??
        []) as Subscription[]) {
        this.streams.set(subscription.stream_id, subscription);
        this.subscriptions.set(subscription.stream_id, subscription);
      }
    } else if (event.op === "remove") {
      for (const { stream_id } of (event.subscriptions ?? []) as {
        stream_id: number;
      }[]) {
        const subscription = this.subscriptions.get(stream_id);
        if (!subscription) continue;
        this.subscriptions.delete(stream_id);
        this.streams.set(stream_id, asStream(subscription));
      }
    } else if (event.op === "update") {
      // `in_home_view` is the old, inverted name of `is_muted`.
      const inverted = event.property === "in_home_view";
      const property = (
        inverted ? "is_muted" : event.property
      ) as keyof typeof SUBSCRIPTION_PROPERTIES;
      const type = SUBSCRIPTION_PROPERTIES[property];
      if (!type || typeof event.value !== type) return;
      const channelId = event.stream_id as number;
      if (!this.subscriptions.has(channelId)) return;
      this.replace(channelId, {
        [property]: inverted ? !event.value : event.value,
      });
    }
  }

  /** https://zulip.com/api/get-events#user_topic */
  handleUserTopicEvent(event: ZulipEvent): void {
    if (
      typeof event.stream_id !== "number" ||
      typeof event.topic_name !== "string" ||
      typeof event.visibility_policy !== "number"
    ) {
      return;
    }
    this.setTopicVisibility(
      event.stream_id,
      event.topic_name,
      event.visibility_policy,
    );
  }

  /** A new object for the channel, so that what shows it sees the change. */
  private replace(channelId: number, change: Partial<Subscription>): void {
    const stream = this.streams.get(channelId);
    if (!stream) return;
    const next = { ...stream, ...change };
    this.streams.set(channelId, next);
    if (this.subscriptions.has(channelId)) {
      this.subscriptions.set(channelId, next as Subscription);
    }
  }

  private setTopicVisibility(
    channelId: number,
    topic: string,
    policy: number,
  ): void {
    // A policy this app doesn't know is as good as none.
    if (policy === TOPIC_VISIBILITY.none || !VALID_POLICIES.has(policy)) {
      const topics = this.topicVisibility.get(channelId);
      topics?.delete(topicKey(topic));
      if (topics?.size === 0) this.topicVisibility.delete(channelId);
      return;
    }
    let topics = this.topicVisibility.get(channelId);
    if (!topics) {
      topics = new Map();
      this.topicVisibility.set(channelId, topics);
    }
    topics.set(topicKey(topic), policy);
  }
}

const asStream = (subscription: Subscription): ZulipStream => ({
  stream_id: subscription.stream_id,
  name: subscription.name,
  description: subscription.description,
  invite_only: subscription.invite_only,
  is_web_public: subscription.is_web_public,
  is_archived: subscription.is_archived,
});
