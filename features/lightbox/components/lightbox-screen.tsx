import { useRouter } from "expo-router";
import { useVideoPlayer, VideoView } from "expo-video";
import { X } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { ZoomableImage } from "@/features/lightbox/components/zoomable-image";
import type { LightboxParams } from "@/features/lightbox/helpers/lightbox-params";
import { useMessages } from "@/lib/i18n/use-messages";

/**
 * A picture or a video over the whole screen, on black. The realm's own
 * files are fetched with the account's key.
 */
export const LightboxScreen = (props: { media: LightboxParams }) => {
  const m = useMessages();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const store = usePerAccountStore();
  const dismissProgress = useSharedValue(0);
  const { media } = props;

  const headersFor = (uri: string) =>
    uri.startsWith(`${store.realmUrl}/`) ? store.authHeaders : undefined;
  const close = () => router.back();

  const backdrop = useAnimatedStyle(() => ({
    opacity: 1 - dismissProgress.value * 0.8,
  }));

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundColor: "#000" }, backdrop]}
      />
      {media.kind === "image" ? (
        <ZoomableImage
          source={{ uri: media.src, headers: headersFor(media.src) }}
          placeholder={
            media.thumbnailSrc
              ? {
                  uri: media.thumbnailSrc,
                  headers: headersFor(media.thumbnailSrc),
                }
              : undefined
          }
          dismissProgress={dismissProgress}
          onDismiss={close}
        />
      ) : (
        <Video uri={media.src} headers={headersFor(media.src)} />
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={m.common.close}
        hitSlop={12}
        onPress={close}
        style={{
          position: "absolute",
          top: insets.top + 8,
          left: 16,
          width: 40,
          height: 40,
          borderRadius: 20,
          backgroundColor: "rgba(0,0,0,0.5)",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <X size={22} color="#fff" />
      </Pressable>
    </View>
  );
};

/** The platform's own player and controls. */
const Video = (props: { uri: string; headers?: Record<string, string> }) => {
  const player = useVideoPlayer(
    { uri: props.uri, headers: props.headers },
    (created) => created.play(),
  );
  return (
    <VideoView
      player={player}
      nativeControls
      contentFit="contain"
      style={StyleSheet.absoluteFill}
    />
  );
};
