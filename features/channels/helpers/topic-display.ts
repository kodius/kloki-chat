const RESOLVED_PREFIX = "✔ ";

/** A resolved topic's name starts with a check mark, which is shown apart. */
export const isResolvedTopic = (topic: string): boolean =>
  topic.startsWith(RESOLVED_PREFIX);

export const unresolvedTopicName = (topic: string): string =>
  isResolvedTopic(topic) ? topic.slice(RESOLVED_PREFIX.length) : topic;

/** The name to show: the realm's own for the topic whose name is empty. */
export const topicDisplayName = (
  topic: string,
  emptyTopicDisplayName: string,
): string => unresolvedTopicName(topic) || emptyTopicDisplayName;
