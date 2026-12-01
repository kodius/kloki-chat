import { Image } from "expo-image";
import { Play } from "lucide-react-native";
import { createContext, use } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
  type PressableProps,
} from "react-native";

import type { ContentTheme } from "@/features/content/components/content-theme";
import { fitInBox } from "@/features/content/helpers/media-size";
import type { BlockNode, ContentImage } from "@/features/content/model/nodes";
import type { LightboxParams } from "@/features/lightbox/helpers/lightbox-params";

/**
 * What a press and hold on media does: it belongs to whatever holds the media
 * (a message, with its actions), which a pressable of its own would keep from it.
 */
export const MediaLongPress = createContext<(() => void) | undefined>(
  undefined,
);

const MediaPressable = (props: PressableProps) => {
  const onLongPress = use(MediaLongPress);
  return (
    <Pressable delayLongPress={350} onLongPress={onLongPress} {...props} />
  );
};

/** What media needs of its surroundings. */
export type MediaContext = {
  resolveUrl: (url: string) => string;
  /** Headers that let the realm's own files through. */
  imageHeaders: Record<string, string>;
  realmUrl: string;
  openLink: (href: string) => void;
  /** Shows a picture or a video full screen. */
  openMedia: (media: LightboxParams) => void;
};

const SINGLE_BOX = { maxWidth: 260, maxHeight: 200 };
const TILE = 104;
const INLINE_BOX = { maxWidth: 200, maxHeight: 120 };

/** A picture from the realm or elsewhere, the realm's with the API key. */
export const sourceFor = (url: string, context: MediaContext) => {
  const uri = context.resolveUrl(url);
  return {
    uri,
    headers: uri.startsWith(`${context.realmUrl}/`)
      ? context.imageHeaders
      : undefined,
  };
};

type Shared = { theme: ContentTheme; context: MediaContext };

const openImage = (image: ContentImage, context: MediaContext) => {
  const original = image.originalSrc ?? image.src;
  if (!original) return;
  context.openMedia({
    kind: "image",
    src: context.resolveUrl(original),
    thumbnailSrc: image.src ? context.resolveUrl(image.src) : undefined,
    width: image.width,
    height: image.height,
  });
};

const Picture = ({
  image,
  size,
  theme,
  context,
}: Shared & {
  image: ContentImage;
  size: { width: number; height: number };
}) => (
  <MediaPressable
    accessibilityRole="imagebutton"
    disabled={image.loading && !image.originalSrc}
    onPress={() => openImage(image, context)}
    style={[
      size,
      {
        borderRadius: 8,
        overflow: "hidden",
        backgroundColor: theme.imagePlaceholder,
        alignItems: "center",
        justifyContent: "center",
      },
    ]}
  >
    {image.src ? (
      <Image
        source={sourceFor(image.src, context)}
        contentFit="cover"
        autoplay={image.animated}
        style={size}
      />
    ) : (
      // The server hasn't made the thumbnail yet; the message is edited
      // when it has.
      <ActivityIndicator color={theme.icon} />
    )}
  </MediaPressable>
);

/** Previews of uploaded or linked images: one large, or several as tiles. */
export const ImageList = ({
  node,
  theme,
  context,
}: Shared & { node: Extract<BlockNode, { kind: "imageList" }> }) => {
  const [only] = node.images;
  if (node.images.length === 1) {
    return (
      <Picture
        image={only}
        size={fitInBox(only, SINGLE_BOX)}
        theme={theme}
        context={context}
      />
    );
  }
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
      {node.images.map((image, index) => (
        <Picture
          key={index}
          image={image}
          size={{ width: TILE, height: TILE }}
          theme={theme}
          context={context}
        />
      ))}
    </View>
  );
};

/** An image in the flow of a paragraph. */
export const InlineImage = ({
  image,
  theme,
  context,
}: Shared & { image: ContentImage }) => (
  <Picture
    image={image}
    size={fitInBox(image, INLINE_BOX)}
    theme={theme}
    context={context}
  />
);

const PlayBadge = () => (
  <View
    style={{
      position: "absolute",
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: "rgba(0,0,0,0.55)",
      alignItems: "center",
      justifyContent: "center",
    }}
  >
    <Play size={22} color="#fff" fill="#fff" />
  </View>
);

const VIDEO_SIZE = { width: 260, height: 146 };

/** A video uploaded to the realm: a dark frame that plays it full screen. */
export const VideoPreview = ({
  node,
  context,
}: Shared & { node: Extract<BlockNode, { kind: "video" }> }) => (
  <MediaPressable
    accessibilityRole="button"
    accessibilityLabel={node.title ?? undefined}
    onPress={() =>
      context.openMedia({ kind: "video", src: context.resolveUrl(node.src) })
    }
    style={[
      VIDEO_SIZE,
      {
        borderRadius: 8,
        backgroundColor: "#111",
        alignItems: "center",
        justifyContent: "center",
      },
    ]}
  >
    <PlayBadge />
  </MediaPressable>
);

/** A video on another site: its picture, leading there. */
export const EmbedVideo = ({
  node,
  theme,
  context,
}: Shared & { node: Extract<BlockNode, { kind: "embedVideo" }> }) => (
  <MediaPressable
    accessibilityRole="link"
    onPress={() => context.openLink(node.href)}
    style={[
      VIDEO_SIZE,
      {
        borderRadius: 8,
        overflow: "hidden",
        backgroundColor: theme.imagePlaceholder,
        alignItems: "center",
        justifyContent: "center",
      },
    ]}
  >
    <Image
      source={sourceFor(node.previewSrc, context)}
      contentFit="cover"
      style={VIDEO_SIZE}
    />
    <PlayBadge />
  </MediaPressable>
);

/** A linked page's picture, title and description, leading to the page. */
export const WebsitePreview = ({
  node,
  theme,
  context,
}: Shared & { node: Extract<BlockNode, { kind: "websitePreview" }> }) => (
  <MediaPressable
    accessibilityRole="link"
    onPress={() => context.openLink(node.href)}
    style={{
      flexDirection: "row",
      gap: 10,
      borderLeftWidth: 3,
      borderLeftColor: theme.spoilerBorder,
      paddingLeft: 10,
    }}
  >
    <Image
      source={sourceFor(node.imageSrc, context)}
      contentFit="cover"
      style={{
        width: 80,
        height: 80,
        borderRadius: 6,
        backgroundColor: theme.imagePlaceholder,
      }}
    />
    <View style={{ flex: 1, justifyContent: "center", gap: 2 }}>
      {node.title ? (
        <Text numberOfLines={2} style={[theme.text, theme.strong, theme.link]}>
          {node.title}
        </Text>
      ) : null}
      {node.description ? (
        <Text numberOfLines={3} style={theme.caption}>
          {node.description}
        </Text>
      ) : null}
    </View>
  </MediaPressable>
);
