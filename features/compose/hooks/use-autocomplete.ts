import { useEffect, useMemo } from "react";

import type { PerAccountStore } from "@/features/account-store/store/per-account-store";
import {
  channelLinkMarkdown,
  channelResults,
} from "@/features/autocomplete/model/channel-results";
import { emojiResults } from "@/features/autocomplete/model/emoji-results";
import {
  autocompleteIntent,
  type AutocompleteIntent,
} from "@/features/autocomplete/model/intent";
import {
  mentionMarkdown,
  mentionResults,
} from "@/features/autocomplete/model/mention-results";
import type { Narrow } from "@/features/messages/helpers/narrow";
import type { Message } from "@/lib/zulip/types";
import { useWatch } from "@/lib/store/use-watch";

/** One row of the list of completions. */
export type Suggestion = {
  key: string;
  title: string;
  subtitle?: string;
  /** What stands before the title: a user's photo, an emoji, or a symbol. */
  lead:
    | { kind: "user"; userId: number }
    | { kind: "emoji"; emoji: string }
    | { kind: "image"; url: string }
    | { kind: "symbol"; symbol: "group" | "wildcard" | "channel" };
  /** The Markdown that goes into the message. */
  replacement: string;
};

const LIMIT = 30;

/**
 * The completions for what is being typed at the cursor: none when the
 * cursor isn't in a mention, an emoji name or a channel link.
 */
export const useAutocomplete = (args: {
  store: PerAccountStore;
  narrow: Narrow;
  /** The messages on screen: who wrote them is likelier to be mentioned. */
  messages: Message[];
  text: string;
  selection: { start: number; end: number };
  labels: {
    wildcardAll: string;
    wildcardTopic: string;
    group: string;
  };
}): { intent: AutocompleteIntent | null; suggestions: Suggestion[] } => {
  const { store, narrow, messages, text, selection, labels } = args;
  const emoji = useWatch(store.emoji);

  const intent = useMemo(
    () => autocompleteIntent(text, selection),
    [text, selection],
  );
  const kind = intent?.kind;
  useEffect(() => {
    if (kind === "emoji") store.emoji.ensureLoaded();
  }, [kind, store]);

  const suggestions = useMemo((): Suggestion[] => {
    if (!intent) return [];
    switch (intent.kind) {
      case "mention": {
        const inConversation = new Map<number, number>();
        const inChannel = new Map<number, number>();
        for (const message of messages) {
          inChannel.set(message.sender_id, message.id);
          if (
            narrow.kind !== "topic" ||
            message.subject.toLowerCase() === narrow.topic.toLowerCase()
          ) {
            inConversation.set(message.sender_id, message.id);
          }
        }
        const inDms = new Map<number, number>();
        for (const entry of store.recentDms.sorted) {
          for (const userId of entry.narrow.allRecipientIds) {
            if (userId === store.selfUserId) continue;
            if ((inDms.get(userId) ?? 0) < entry.maxMessageId) {
              inDms.set(userId, entry.maxMessageId);
            }
          }
        }
        const users = [...store.users.all()];
        const nameCounts = new Map<string, number>();
        for (const user of users) {
          nameCounts.set(
            user.fullName,
            (nameCounts.get(user.fullName) ?? 0) + 1,
          );
        }
        const options = {
          silent: intent.silent,
          isNameAmbiguous: (name: string) => (nameCounts.get(name) ?? 0) > 1,
        };
        return mentionResults(
          { raw: intent.query, silent: intent.silent },
          users,
          [...store.userGroups.all()].map((group) => ({
            id: group.id,
            name: group.name,
            isSystemGroup: group.is_system_group,
            deactivated: group.deactivated === true,
          })),
          {
            selfUserId: store.selfUserId,
            toChannel: narrow.kind === "topic" || narrow.kind === "channel",
            latestMessageIdInConversation: (id) =>
              inConversation.get(id) ?? null,
            latestMessageIdInChannel: (id) => inChannel.get(id) ?? null,
            latestDmMessageId: (id) => inDms.get(id) ?? null,
          },
        )
          .slice(0, LIMIT)
          .map((result): Suggestion => {
            const replacement = mentionMarkdown(result, options);
            switch (result.kind) {
              case "user":
                return {
                  key: `user:${result.userId}`,
                  title: result.fullName,
                  lead: { kind: "user", userId: result.userId },
                  replacement,
                };
              case "group":
                return {
                  key: `group:${result.id}`,
                  title: result.name,
                  subtitle: labels.group,
                  lead: { kind: "symbol", symbol: "group" },
                  replacement,
                };
              case "wildcard":
                return {
                  key: `wildcard:${result.option}`,
                  title: `@${result.option}`,
                  subtitle:
                    result.option === "topic"
                      ? labels.wildcardTopic
                      : labels.wildcardAll,
                  lead: { kind: "symbol", symbol: "wildcard" },
                  replacement,
                };
            }
          });
      }
      case "emoji":
        return emojiResults(intent.query, emoji.candidates(), LIMIT).map(
          (candidate): Suggestion => ({
            key: `${candidate.kind}:${candidate.code}`,
            title: `:${candidate.name}:`,
            lead:
              candidate.kind === "unicode"
                ? { kind: "emoji", emoji: candidate.emoji }
                : { kind: "image", url: candidate.url },
            replacement: `:${candidate.name}:`,
          }),
        );
      case "channel":
        return channelResults(intent.query, store.channels.streams.values(), {
          composingToChannelId:
            narrow.kind === "topic" || narrow.kind === "channel"
              ? narrow.channelId
              : null,
          isSubscribed: (id) => store.channels.subscriptions.has(id),
        })
          .slice(0, LIMIT)
          .map((channel): Suggestion => ({
            key: `channel:${channel.stream_id}`,
            title: channel.name,
            lead: { kind: "symbol", symbol: "channel" },
            replacement: channelLinkMarkdown(channel),
          }));
    }
    // The stores are read when the query changes: what is typed is what
    // makes the list worth computing again.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see above
  }, [intent, messages, narrow, emoji.version, labels]);

  return { intent, suggestions };
};
