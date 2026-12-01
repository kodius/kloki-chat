import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { ArrowUp, Camera, Check, Pencil, Plus, X } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { useKeyboardState } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { _Text } from "@/components/ui/text";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { topicResults } from "@/features/autocomplete/model/channel-results";
import { applyCompletion } from "@/features/autocomplete/model/intent";
import { topicDisplayName } from "@/features/channels/helpers/topic-display";
import {
  GlassSurface,
  HAS_GLASS,
} from "@/features/compose/components/glass-surface";
import { SuggestionList } from "@/features/compose/components/suggestion-list";
import {
  uploadFile,
  type FileToUpload,
} from "@/features/compose/helpers/upload-file";
import {
  fileLink,
  insertAtCursor,
  uploadPlaceholder,
} from "@/features/compose/helpers/upload-text";
import {
  useAutocomplete,
  type Suggestion,
} from "@/features/compose/hooks/use-autocomplete";
import {
  topicNarrow,
  type ChannelNarrow,
  type SendableNarrow,
} from "@/features/messages/helpers/narrow";
import { TypingIndicator } from "@/features/typing/components/typing-indicator";
import { useThemeColor } from "@/hooks/use-theme-color";
import { cn } from "@/lib/cn";
import { FONT_FAMILY } from "@/lib/fonts";
import { interpolate } from "@/lib/i18n/interpolate";
import { useMessages } from "@/lib/i18n/use-messages";
import { chooseOption } from "@/lib/native/choose-option";
import { useWatch } from "@/lib/store/use-watch";
import type { Message } from "@/lib/zulip/types";

type Props = {
  /** Where messages go: a conversation, or a channel whose topic is asked for. */
  narrow: SendableNarrow | ChannelNarrow;
  placeholder: string;
  /** The messages on screen, for ranking who to suggest in a mention. */
  messages: Message[];
  /** The message being edited, if one is. */
  editingMessageId: number | null;
  onEditingDone: () => void;
  /** A message was sent from here. */
  onSent: () => void;
  /**
   * Text to add to what is being written (a quote, say). A new object each
   * time, so that the same text can be added twice.
   */
  insertion: { text: string } | null;
};

/** https://zulip.com/api/send-message#parameter-topic */
const MAX_TOPIC_LENGTH = 60;

const MIN_INPUT_HEIGHT = 44;

const INPUT_TEXT = {
  fontFamily: FONT_FAMILY,
  fontSize: 17,
  lineHeight: 22,
} as const;

const ROUND_BUTTON = {
  width: 44,
  height: 44,
  borderRadius: 22,
  alignItems: "center",
  justifyContent: "center",
} as const;
const MAX_INPUT_HEIGHT = 128;

type UploadState = { id: number; name: string; fraction: number };
type Panel = "none" | "snippets";

/**
 * Where a message is written: the text, with completions for mentions,
 * emoji and channel links as they are typed; the topic, in a channel;
 * files to attach; saved snippets; and, when asked, the text of an earlier
 * message to change.
 */
export const ComposeBox = (props: Props) => {
  const m = useMessages();
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardState((state) => state.isVisible);
  const store = usePerAccountStore();
  const topics = useWatch(store.topics);
  const foreground = useThemeColor("--foreground");
  const muted = useThemeColor("--muted-foreground");
  const { narrow, editingMessageId } = props;

  const [text, setText] = useState("");
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  // Set for one render after the text was changed from here, to put the
  // cursor where it belongs; then the input has it again.
  const [forcedSelection, setForcedSelection] = useState<{
    start: number;
    end: number;
  } | null>(null);
  const [topic, setTopic] = useState("");
  const [topicFocused, setTopicFocused] = useState(false);
  const [uploads, setUploads] = useState<UploadState[]>([]);
  const [panel, setPanel] = useState<Panel>("none");
  const [textHeight, setTextHeight] = useState(0);
  const [editLoading, setEditLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  // What was being written when an edit began, to give back when it ends.
  const [draft, setDraft] = useState("");
  const [editFor, setEditFor] = useState<number | null>(null);
  const endEditingRef = useRef(() => {});
  const textRef = useRef(text);
  textRef.current = text;
  const nextUploadId = useRef(1);

  const destination: SendableNarrow =
    narrow.kind === "channel"
      ? topicNarrow(narrow.channelId, topic.trim())
      : narrow;
  const topicMissing =
    narrow.kind === "channel" && store.mandatoryTopics && topic.trim() === "";

  const replaceText = (next: string, cursor: number) => {
    setText(next);
    setSelection({ start: cursor, end: cursor });
    setForcedSelection({ start: cursor, end: cursor });
  };

  // Editing: the box takes the message's own Markdown, and gives back what
  // was being written when the edit ends.
  if (editingMessageId !== editFor) {
    setEditFor(editingMessageId);
    if (editingMessageId !== null) {
      setDraft(text);
      setText("");
      setEditLoading(true);
    }
  }
  useEffect(() => {
    if (editingMessageId === null) return;
    let cancelled = false;
    store.messages
      .getRawContent(editingMessageId)
      .then((raw) => {
        if (!cancelled) replaceText(raw, raw.length);
      })
      .catch(() => {
        if (cancelled) return;
        Alert.alert(m.compose.editLoadFailed);
        endEditingRef.current();
      })
      .finally(() => {
        if (!cancelled) setEditLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // Only when another message is taken up for editing.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see above
  }, [editingMessageId, store]);

  const { insertion } = props;
  useEffect(() => {
    if (!insertion) return;
    const current = textRef.current;
    const next =
      current === "" || current.endsWith("\n")
        ? current + insertion.text
        : `${current}\n${insertion.text}`;
    replaceText(next, next.length);
  }, [insertion]);

  // Whoever leaves the screen has stopped typing.
  useEffect(
    () => () => store.typingNotifier.stoppedComposing(),
    [store.typingNotifier],
  );

  // The topics of the channel, to suggest from in the topic field.
  const channelId = narrow.kind === "channel" ? narrow.channelId : null;
  useEffect(() => {
    if (channelId !== null) store.topics.fetch(channelId).catch(() => {});
  }, [channelId, store]);

  const { intent, suggestions } = useAutocomplete({
    store,
    narrow,
    messages: props.messages,
    text,
    selection,
    labels: {
      wildcardAll: m.compose.wildcardAll,
      wildcardTopic: m.compose.wildcardTopic,
      group: m.compose.userGroup,
    },
  });

  const topicSuggestions =
    topicFocused && channelId !== null
      ? topicResults(
          topic,
          topics.channelTopics(channelId) ?? [],
          store.emptyTopicDisplayName,
        ).slice(0, 20)
      : [];

  const handleChangeText = (next: string) => {
    setText(next);
    if (editingMessageId !== null) return;
    if (next.trim() === "") store.typingNotifier.stoppedComposing();
    else if (!topicMissing) store.typingNotifier.keystroke(destination);
  };

  const pick = (suggestion: Suggestion) => {
    if (!intent) return;
    const applied = applyCompletion(
      text,
      selection.end,
      intent,
      suggestion.replacement,
    );
    replaceText(applied.text, applied.cursor);
  };

  const startUpload = (file: FileToUpload, size: number | null) => {
    if (store.maxUploadBytes === 0) {
      Alert.alert(m.compose.uploadsDisabled);
      return;
    }
    if (size !== null && size > store.maxUploadBytes) {
      Alert.alert(
        m.compose.fileTooLargeTitle,
        interpolate(m.compose.fileTooLargeMessage, {
          name: file.name,
          size: Math.floor(store.maxUploadBytes / (1024 * 1024)),
        }),
      );
      return;
    }
    const id = nextUploadId.current++;
    const placeholder = uploadPlaceholder(
      interpolate(m.compose.uploading, { name: file.name }),
      textRef.current,
    );
    const inserted = insertAtCursor(
      textRef.current,
      Math.min(selection.end, textRef.current.length),
      placeholder,
    );
    textRef.current = inserted.text;
    replaceText(inserted.text, inserted.cursor);
    setUploads((current) => [...current, { id, name: file.name, fraction: 0 }]);

    const swap = (replacement: string) => {
      const current = textRef.current;
      // The user may have deleted it meanwhile: then there is nothing to do.
      if (!current.includes(placeholder)) return;
      const next = current.replace(placeholder, replacement);
      textRef.current = next;
      setText(next);
    };
    uploadFile({
      realmUrl: store.realmUrl,
      headers: store.authHeaders,
      file,
      onProgress: (fraction) =>
        setUploads((current) =>
          current.map((upload) =>
            upload.id === id ? { ...upload, fraction } : upload,
          ),
        ),
    })
      .done.then((path) => swap(fileLink(file.name, path)))
      .catch((error: unknown) => {
        swap("");
        Alert.alert(
          interpolate(m.compose.uploadFailed, { name: file.name }),
          error instanceof Error && !error.message.startsWith("upload:")
            ? error.message
            : undefined,
        );
      })
      .finally(() =>
        setUploads((current) => current.filter((upload) => upload.id !== id)),
      );
  };

  const pickFromLibrary = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images", "videos"],
      allowsMultipleSelection: true,
      quality: 1,
    });
    if (result.canceled) return;
    for (const asset of result.assets) {
      startUpload(
        {
          uri: asset.uri,
          name: asset.fileName ?? asset.uri.split("/").pop() ?? "file",
          mimeType: asset.mimeType ?? "application/octet-stream",
        },
        asset.fileSize ?? null,
      );
    }
  };

  const takePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(m.compose.cameraDeniedTitle, m.compose.cameraDeniedMessage);
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 1 });
    if (result.canceled) return;
    const [asset] = result.assets;
    startUpload(
      {
        uri: asset.uri,
        name: asset.fileName ?? `photo-${Date.now()}.jpg`,
        mimeType: asset.mimeType ?? "image/jpeg",
      },
      asset.fileSize ?? null,
    );
  };

  const pickFile = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      multiple: true,
      copyToCacheDirectory: true,
    });
    if (result.canceled) return;
    for (const asset of result.assets) {
      startUpload(
        {
          uri: asset.uri,
          name: asset.name,
          mimeType: asset.mimeType ?? "application/octet-stream",
        },
        asset.size ?? null,
      );
    }
  };

  const snippets = store.savedSnippets.sorted();

  const attach = () =>
    chooseOption<() => unknown>({
      title: m.compose.attach,
      options: [
        { label: m.compose.fromLibrary, value: pickFromLibrary },
        { label: m.compose.fromCamera, value: takePhoto },
        { label: m.compose.fromFiles, value: pickFile },
        ...(snippets.length > 0
          ? [
              {
                label: m.compose.snippets,
                value: () => setPanel("snippets"),
              },
            ]
          : []),
      ],
      cancelLabel: m.channels.cancel,
      onChoose: (run) =>
        void Promise.resolve(run()).catch(() =>
          Alert.alert(m.compose.pickFailed),
        ),
    });

  const content = text.trim();
  const busy = uploads.length > 0 || editLoading || saving;
  const canSend = content !== "" && !busy && !topicMissing;

  const endEditing = () => {
    replaceText(draft, draft.length);
    setDraft("");
    props.onEditingDone();
  };
  endEditingRef.current = endEditing;

  const handleSend = async () => {
    if (!canSend) return;
    if (editingMessageId !== null) {
      setSaving(true);
      try {
        await store.messages.editContent(editingMessageId, content);
        endEditing();
      } catch {
        Alert.alert(m.compose.editFailed);
      } finally {
        setSaving(false);
      }
      return;
    }
    void store.messages.sendMessage(destination, content);
    store.typingNotifier.stoppedComposing();
    setText("");
    props.onSent();
  };

  return (
    // Without glass to float on, the messages would show between the buttons.
    <View className={HAS_GLASS ? undefined : "bg-background"}>
      {editingMessageId === null && narrow.kind !== "channel" ? (
        <TypingIndicator narrow={narrow} />
      ) : null}

      {panel === "snippets" ? (
        <SuggestionList
          suggestions={snippets.map((snippet) => ({
            key: String(snippet.id),
            title: snippet.title,
            subtitle: snippet.content.replace(/\s+/g, " "),
            lead: { kind: "symbol", symbol: "channel" },
            replacement: snippet.content,
          }))}
          onPick={(snippet) => {
            const inserted = insertAtCursor(
              text,
              Math.min(selection.end, text.length),
              snippet.replacement,
            );
            replaceText(inserted.text, inserted.cursor);
            setPanel("none");
          }}
        />
      ) : topicSuggestions.length > 0 ? (
        <SuggestionList
          suggestions={topicSuggestions.map((name) => ({
            key: name.toLowerCase(),
            title: topicDisplayName(name, store.emptyTopicDisplayName),
            lead: { kind: "symbol", symbol: "channel" },
            replacement: name,
          }))}
          onPick={(suggestion) => setTopic(suggestion.replacement)}
        />
      ) : (
        <SuggestionList suggestions={suggestions} onPick={pick} />
      )}

      {editingMessageId !== null ? (
        <View className="flex-row items-center gap-2 px-screen py-1.5">
          <Pencil size={16} color={muted} />
          <_Text variant="label" className="flex-1">
            {m.compose.editing}
          </_Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={m.compose.cancelEdit}
            hitSlop={12}
            onPress={endEditing}
          >
            <X size={20} color={muted} />
          </Pressable>
        </View>
      ) : null}

      {uploads.map((upload) => (
        <View key={upload.id} className="gap-1 px-screen py-1">
          <_Text variant="caption" numberOfLines={1}>
            {interpolate(m.compose.uploading, { name: upload.name })}
          </_Text>
          <View className="h-1 overflow-hidden rounded-full bg-card">
            <View
              className="h-1 rounded-full bg-primary"
              style={{ width: `${Math.round(upload.fraction * 100)}%` }}
            />
          </View>
        </View>
      ))}

      <View
        className="flex-row items-end gap-2 px-3 pt-2"
        // Above the keyboard there is no home indicator to keep clear of.
        style={{ paddingBottom: keyboardOpen ? 8 : Math.max(insets.bottom, 8) }}
      >
        {editingMessageId === null ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={m.compose.attach}
            hitSlop={6}
            onPress={attach}
          >
            <GlassSurface style={ROUND_BUTTON}>
              <Plus size={22} color={foreground} />
            </GlassSurface>
          </Pressable>
        ) : null}

        {/* One field: the topic, in a channel, above the text, with the
            button that sends it inside. */}
        <GlassSurface style={{ flex: 1, borderRadius: 22 }}>
          {narrow.kind === "channel" && editingMessageId === null ? (
            <TextInput
              value={topic}
              onChangeText={setTopic}
              onFocus={() => setTopicFocused(true)}
              onBlur={() => setTopicFocused(false)}
              placeholder={
                store.mandatoryTopics
                  ? m.conversation.topicPlaceholder
                  : store.emptyTopicDisplayName
              }
              placeholderTextColor={muted}
              maxLength={MAX_TOPIC_LENGTH}
              returnKeyType="next"
              className="h-10 border-b border-border px-4 py-0 text-[15px] font-semibold"
              style={{ fontFamily: FONT_FAMILY, color: foreground }}
            />
          ) : null}
          <View className="flex-row items-end">
            <TextInput
              value={text}
              onChangeText={handleChangeText}
              selection={forcedSelection ?? undefined}
              onSelectionChange={(event) => {
                setSelection(event.nativeEvent.selection);
                if (forcedSelection) setForcedSelection(null);
              }}
              editable={!editLoading}
              placeholder={props.placeholder}
              placeholderTextColor={muted}
              multiline
              className="flex-1 px-4"
              style={{
                ...INPUT_TEXT,
                // Uneven, to sit a line of this font in the middle.
                paddingTop: 12,
                paddingBottom: 10,
                color: foreground,
                height: Math.min(
                  MAX_INPUT_HEIGHT,
                  Math.max(MIN_INPUT_HEIGHT, textHeight + 22),
                ),
              }}
            />
            {/* The input's height is set from this copy of its text: left to
                itself it grows with the text but doesn't shrink back, and
                the size it reports stops following once the height is set. */}
            <Text
              aria-hidden
              pointerEvents="none"
              onLayout={(event) =>
                setTextHeight(event.nativeEvent.layout.height)
              }
              className="absolute inset-x-0 top-0 px-4 opacity-0"
              style={INPUT_TEXT}
            >
              {text}
              {"\u200b"}
            </Text>
            {editLoading ? (
              <View className="absolute inset-0 items-center justify-center">
                <ActivityIndicator color={muted} />
              </View>
            ) : null}
          </View>
        </GlassSurface>

        {/* Nothing written yet: the camera, the quickest thing to send.
            Otherwise the button that sends. */}
        {content === "" && editingMessageId === null && !busy ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={m.compose.fromCamera}
            hitSlop={6}
            onPress={() =>
              void takePhoto().catch(() => Alert.alert(m.compose.pickFailed))
            }
          >
            <GlassSurface style={ROUND_BUTTON}>
              <Camera size={22} color={foreground} />
            </GlassSurface>
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              editingMessageId === null
                ? m.conversation.send
                : m.compose.saveEdit
            }
            disabled={!canSend}
            hitSlop={6}
            onPress={() => void handleSend()}
            className={cn("bg-primary", !canSend && "opacity-40")}
            style={ROUND_BUTTON}
          >
            {editingMessageId === null ? (
              <ArrowUp size={22} strokeWidth={2.5} color="#fff" />
            ) : (
              <Check size={22} strokeWidth={2.5} color="#fff" />
            )}
          </Pressable>
        )}
      </View>
    </View>
  );
};
