import { Image, type ImageSource } from "expo-image";
import { useWindowDimensions } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

type Props = {
  source: ImageSource;
  /** Shown until `source` has loaded: what the list had drawn already. */
  placeholder?: ImageSource;
  /** How far the image has been dragged towards closing, 0 to 1. */
  dismissProgress: SharedValue<number>;
  onDismiss: () => void;
};

const MAX_SCALE = 5;
const DOUBLE_TAP_SCALE = 2.5;
/** A drag this far down or up, or a flick, closes the viewer. */
const DISMISS_DISTANCE = 120;
const DISMISS_VELOCITY = 900;

/**
 * A picture filling the screen: pinch or double-tap to zoom, drag to move
 * around while zoomed, and drag it away vertically to close.
 */
export const ZoomableImage = (props: Props) => {
  const { width, height } = useWindowDimensions();
  const { dismissProgress, onDismiss } = props;

  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);

  const reset = () => {
    "worklet";
    scale.value = withTiming(1);
    savedScale.value = 1;
    x.value = withTiming(0);
    y.value = withTiming(0);
    savedX.value = 0;
    savedY.value = 0;
  };

  /** How far the picture may move at this zoom before its edge shows. */
  const clampOffset = (value: number, size: number, zoom: number) => {
    "worklet";
    const limit = (size * (zoom - 1)) / 2;
    return Math.min(limit, Math.max(-limit, value));
  };

  const pinch = Gesture.Pinch()
    .onUpdate((event) => {
      scale.value = Math.min(
        MAX_SCALE,
        Math.max(0.8, savedScale.value * event.scale),
      );
    })
    .onEnd(() => {
      if (scale.value <= 1) {
        reset();
        return;
      }
      savedScale.value = scale.value;
      x.value = withTiming(clampOffset(x.value, width, scale.value));
      y.value = withTiming(clampOffset(y.value, height, scale.value));
      savedX.value = clampOffset(x.value, width, scale.value);
      savedY.value = clampOffset(y.value, height, scale.value);
    });

  const pan = Gesture.Pan()
    .onUpdate((event) => {
      if (savedScale.value > 1) {
        x.value = clampOffset(
          savedX.value + event.translationX,
          width,
          scale.value,
        );
        y.value = clampOffset(
          savedY.value + event.translationY,
          height,
          scale.value,
        );
        return;
      }
      y.value = event.translationY;
      dismissProgress.value = Math.min(
        1,
        Math.abs(event.translationY) / (DISMISS_DISTANCE * 2.5),
      );
    })
    .onEnd((event) => {
      if (savedScale.value > 1) {
        savedX.value = x.value;
        savedY.value = y.value;
        return;
      }
      if (
        Math.abs(event.translationY) > DISMISS_DISTANCE ||
        Math.abs(event.velocityY) > DISMISS_VELOCITY
      ) {
        y.value = withTiming(Math.sign(event.translationY) * height);
        dismissProgress.value = withTiming(1);
        scheduleOnRN(onDismiss);
        return;
      }
      y.value = withSpring(0);
      dismissProgress.value = withTiming(0);
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      if (savedScale.value > 1) {
        reset();
        return;
      }
      scale.value = withTiming(DOUBLE_TAP_SCALE);
      savedScale.value = DOUBLE_TAP_SCALE;
    });

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value },
      { scale: scale.value },
    ],
  }));

  return (
    <GestureDetector gesture={Gesture.Simultaneous(pinch, pan, doubleTap)}>
      <Animated.View style={[{ width, height }, style]}>
        <Image
          source={props.source}
          placeholder={props.placeholder}
          placeholderContentFit="contain"
          contentFit="contain"
          transition={150}
          style={{ width, height }}
        />
      </Animated.View>
    </GestureDetector>
  );
};
