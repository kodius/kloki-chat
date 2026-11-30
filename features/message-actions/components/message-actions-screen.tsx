import * as Clipboard from "expo-clipboard";
import { useRouter } from "expo-router";
import {
  CheckCheck,
  Copy,
  Flag,
  Link2,
  MailOpen,
  Pencil,
  Plus,
  Quote,
  Share2,
  Star,
  StarOff,
  type LucideIcon,
} from "lucide-react-native";
import { Alert, Pressable, ScrollView, Share, View } from "react-native";

import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import {
  emojiFromCode,
  POPULAR_EMOJI_CODES,
} from "@/features/autocomplete/model/emoji-results";
import { composeRequests } from "@/features/compose/helpers/compose-requests";
import { messageLink } from "@/features/content/helpers/internal-link";
import { quoteAndReply } from "@/features/message-actions/helpers/quote";
import {
  isConversation,
  narrowOfMessage,
  narrowToRouteParam,
  type Narrow,
} from "@/features/messages/helpers/narrow";
import { groupReactions } from "@/features/reactions/model/reactions";
import { useThemeColor } from "@/hooks/use-theme-color";
import { cn } from "@/lib/cn";
import { useMessages } from "@/lib/i18n/use-messages";
import { chooseOption } from "@/lib/native/choose-option";
import type { Message } from "@/lib/zulip/types";

/** The server's names for why a message is reported. */
const REPORT_TYPES = ["spam", "harassment", "inappropriate", "norms"] as const;

/**
 * What can be done with a message: react, star, quote, copy, share, edit
 * one's own, see who read it, report it. Shown as a sheet over the
 * conversation the message was pressed in.
 */
export const MessageActionsScreen = (props: {
  message: Message;
  /** The narrow of the list the message was pressed in. */
  narrow: Narrow;
}) => {
  const m = useMessages();
  const router = useRouter();
  const store = usePerAccountStore();
  const { message, narrow } = props;

  const own = narrowOfMessage(message, store.selfUserId);
  const starred = message.flags.includes("starred");
  const canCompose = narrow.kind === "channel" || isConversation(narrow);
  const reacted = new Set(
    groupReactions(message.reactions, store.selfUserId)
      .filter((group) => group.selfReacted)
      .map((group) => group.emojiCode),
  );

  const close = () => router.back();
  const failed = () => Alert.alert(m.messageActions.failed);
  /** Closes the sheet and does the thing; says so if it fails. */
  const run = (action: () => Promise<unknown>) => {
    close();
    action().catch(failed);
  };

  const link = () =>
    own
      ? messageLink(
          store.realmUrl,
          own,
          message.id,
          own.kind === "topic"
            ? (store.channels.streams.get(own.channelId)?.name ?? null)
            : null,
        )
      : store.realmUrl;

  const react = (code: string) => {
    const name = store.emoji
      .candidates()
      .find(
        (candidate) => candidate.kind === "unicode" && candidate.code === code,
      )?.name;
    // The names come with the emoji data; without it, the server's own
    // names for these few are known.
    const emoji = {
      emoji_name: name ?? FALLBACK_NAMES[code] ?? code,
      emoji_code: code,
      reaction_type: "unicode_emoji" as const,
    };
    run(() =>
      reacted.has(code)
        ? store.actions.removeReaction(message.id, emoji)
        : store.actions.addReaction(message.id, emoji),
    );
  };

  const report = () =>
    chooseOption({
      title: m.messageActions.reportTitle,
      message: m.messageActions.reportMessage,
      options: REPORT_TYPES.map((type) => ({
        label: m.messageActions.reportTypes[type],
        value: type,
      })),
      cancelLabel: m.channels.cancel,
      onChoose: (type) =>
        run(async () => {
          await store.actions.reportMessage(message.id, type, "");
          Alert.alert(m.messageActions.reported);
        }),
    });

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 32, paddingTop: 16 }}>
      <View className="flex-row justify-between px-screen pb-3">
        {POPULAR_EMOJI_CODES.map((code) => (
          <Pressable
            key={code}
            accessibilityRole="button"
            accessibilityState={{ selected: reacted.has(code) }}
            onPress={() => react(code)}
            className={cn(
              "size-11 items-center justify-center rounded-full",
              reacted.has(code) ? "bg-primary-100" : "bg-card",
            )}
          >
            <_Text style={{ fontSize: 24, lineHeight: 30 }}>
              {emojiFromCode(code)}
            </_Text>
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={m.messageActions.moreEmoji}
          onPress={() =>
            router.replace({
              pathname: "/account/[accountId]/emoji-picker",
              params: { accountId: store.accountId, messageId: message.id },
            })
          }
          className="size-11 items-center justify-center rounded-full bg-card"
        >
          <PlusIcon />
        </Pressable>
      </View>

      <View className="mx-screen overflow-hidden rounded-xl bg-card">
        <Row
          icon={starred ? StarOff : Star}
          label={starred ? m.messageActions.unstar : m.messageActions.star}
          onPress={() =>
            run(() => store.actions.setStarred(message.id, !starred))
          }
        />
        {canCompose ? (
          <Row
            icon={Quote}
            label={m.messageActions.quote}
            onPress={() =>
              run(async () => {
                const raw = await store.messages.getRawContent(message.id);
                composeRequests.post({
                  kind: "insert",
                  narrowKey: narrow.key,
                  text: quoteAndReply({
                    senderName:
                      store.users.get(message.sender_id)?.fullName ??
                      message.sender_full_name,
                    senderId: message.sender_id,
                    link: link(),
                    rawContent: raw,
                  }),
                });
              })
            }
          />
        ) : null}
        <Row
          icon={Copy}
          label={m.messageActions.copyText}
          onPress={() =>
            run(async () =>
              Clipboard.setStringAsync(
                await store.messages.getRawContent(message.id),
              ),
            )
          }
        />
        <Row
          icon={Link2}
          label={m.messageActions.copyLink}
          onPress={() => run(() => Clipboard.setStringAsync(link()))}
        />
        <Row
          icon={Share2}
          label={m.messageActions.share}
          onPress={() =>
            run(async () => {
              const raw = await store.messages.getRawContent(message.id);
              await Share.share({ message: raw });
            })
          }
        />
        <Row
          icon={MailOpen}
          label={m.messageActions.markUnreadFromHere}
          onPress={() =>
            run(() => store.actions.markUnreadFrom(narrow, message.id))
          }
        />
        {message.sender_id === store.selfUserId && canCompose ? (
          <Row
            icon={Pencil}
            label={m.compose.editMessage}
            onPress={() => {
              close();
              composeRequests.post({
                kind: "edit",
                narrowKey: narrow.key,
                messageId: message.id,
              });
            }}
          />
        ) : null}
        <Row
          icon={CheckCheck}
          label={m.messageActions.readReceipts}
          onPress={() =>
            router.replace({
              pathname: "/account/[accountId]/read-receipts",
              params: { accountId: store.accountId, messageId: message.id },
            })
          }
        />
        {message.sender_id !== store.selfUserId ? (
          <Row
            icon={Flag}
            label={m.messageActions.report}
            destructive
            onPress={report}
          />
        ) : null}
      </View>
    </ScrollView>
  );
};

/** What the server calls the popular emoji, for before its names have come. */
const FALLBACK_NAMES: Record<string, string> = {
  "1f44d": "+1",
  "1f389": "tada",
  "1f642": "slight_smile",
  "2764": "heart",
  "1f6e0": "working_on_it",
  "1f419": "octopus",
};

const PlusIcon = () => {
  const color = useThemeColor("--foreground");
  return <Plus size={22} color={color} />;
};

const Row = (props: {
  icon: LucideIcon;
  label: string;
  destructive?: boolean;
  onPress: () => void;
}) => {
  const foreground = useThemeColor("--foreground");
  const danger = useThemeColor("--danger-600");
  const Icon = props.icon;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={props.onPress}
      className="min-h-12 flex-row items-center gap-3 px-4 py-2.5 active:opacity-60"
    >
      <Icon size={20} color={props.destructive ? danger : foreground} />
      <_Text variant={props.destructive ? "destructive" : "body"}>
        {props.label}
      </_Text>
    </Pressable>
  );
};

/** The route of the sheet for a message pressed in a list of `narrow`. */
export const messageActionsHref = (
  accountId: number,
  messageId: number,
  narrow: Narrow,
) =>
  ({
    pathname: "/account/[accountId]/message-actions",
    params: { accountId, messageId, narrow: narrowToRouteParam(narrow) },
  }) as const;
