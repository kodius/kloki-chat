import * as SplashScreen from "expo-splash-screen";
import { useEffect, useState } from "react";
import {
  StyleSheet,
  useWindowDimensions,
  type LayoutChangeEvent,
} from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { SplashIris } from "@/features/splash/components/splash-iris";
import { SplashLockup } from "@/features/splash/components/splash-lockup";
import {
  LOGO_ASPECT,
  MARK_ORIGIN_X,
  MARK_ORIGIN_Y,
  SPLASH_LOGO_WIDTH,
  type SplashColors,
} from "@/features/splash/helpers/splash-geometry";

type Props = {
  /** The app has loaded what its first screen needs. */
  ready: boolean;
  colors: SplashColors;
  onFinish: () => void;
};

type Surface = {
  width: number;
  height: number;
  /** When the first frame was laid out, which is when the animation starts. */
  shownAt: number;
};

// It leaves when the slower of two clocks is done: the app may be ready in
// 80 ms on a warm start, and a checkmark cut off mid-stroke looks like a
// glitch, not like a fast app.
const MIN_VISIBLE_MS = 800;

const DRAW_DELAY_MS = 90;
const DRAW_MS = 460;
const POP_UP_MS = 220;
const POP_DOWN_MS = 420;

// The exit's length. The logo's layers fade at shares of it (`SplashLockup`),
// and the opening starts once the word is gone.
const EXIT_MS = 740;
const IRIS_DELAY_MS = 190;
const IRIS_MS = 520;
const REDUCED_EXIT_MS = 180;
const STUCK_GRACE_MS = 400;

const DRAW_EASING = Easing.bezier(0.55, 0, 0.2, 1);
const IRIS_EASING = Easing.bezier(0.7, 0, 0.28, 1);

/**
 * The animated half of the launch, over the app while it starts: Kloki GO's,
 * so the two apps open alike.
 *
 * Its first frame is the native splash again: the same logo, the same size,
 * the same background. The native one is let go only once this is laid out,
 * so nothing on screen moves at the swap. Then the checkmark draws itself
 * inside the "o", and on the way out that "o" opens into a hole the app comes
 * through.
 */
export const AnimatedSplash = (props: Props) => {
  const window = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const [surface, setSurface] = useState<Surface | null>(null);
  const [exiting, setExiting] = useState(false);
  const { colors, onFinish: finish } = props;

  const draw = useSharedValue(0);
  const pop = useSharedValue(0);
  const exit = useSharedValue(0);
  const iris = useSharedValue(0);
  const curtain = useSharedValue(1);

  const curtainStyle = useAnimatedStyle(() => ({ opacity: curtain.value }));

  // Before the first layout there is no measured box, and a plane a few
  // points short shows a strip of what is underneath.
  const width = surface?.width ?? window.width;
  const height = surface?.height ?? window.height;

  const logoHeight = SPLASH_LOGO_WIDTH / LOGO_ASPECT;
  const markCenter = {
    x: (width - SPLASH_LOGO_WIDTH) / 2 + SPLASH_LOGO_WIDTH * MARK_ORIGIN_X,
    y: (height - logoHeight) / 2 + logoHeight * MARK_ORIGIN_Y,
  };

  const handleLayout = (event: LayoutChangeEvent) => {
    if (surface !== null) return;
    const box = event.nativeEvent.layout;
    setSurface({ width: box.width, height: box.height, shownAt: Date.now() });

    // A frame after layout: laid out isn't drawn yet, and letting the native
    // splash go a frame early is the one way this swap can flash.
    requestAnimationFrame(() => {
      void SplashScreen.hideAsync();
    });

    if (reducedMotion) {
      draw.value = 1;
      return;
    }

    draw.value = withDelay(
      DRAW_DELAY_MS,
      withTiming(1, { duration: DRAW_MS, easing: DRAW_EASING }),
    );
    pop.value = withSequence(
      withTiming(1, { duration: POP_UP_MS, easing: Easing.out(Easing.quad) }),
      withTiming(0, {
        duration: POP_DOWN_MS,
        easing: Easing.out(Easing.cubic),
      }),
    );
  };

  const runExit = () => {
    // Insurance: this layer covers the whole app, so an animation callback
    // that never came would leave a logo on screen for good. Whichever fires
    // first wins; the other does nothing.
    setTimeout(finish, EXIT_MS + STUCK_GRACE_MS);

    // From here the plane is the masked rectangle's, not the container's
    // background, in the frame the hole starts opening.
    setExiting(true);

    if (reducedMotion) {
      curtain.value = withTiming(0, { duration: REDUCED_EXIT_MS }, (done) => {
        if (done) runOnJS(finish)();
      });
      return;
    }

    exit.value = withTiming(1, { duration: EXIT_MS, easing: Easing.linear });
    iris.value = withDelay(
      IRIS_DELAY_MS,
      withTiming(1, { duration: IRIS_MS, easing: IRIS_EASING }, (done) => {
        if (done) runOnJS(finish)();
      }),
    );
  };

  // `ready` may come before or after the minimum has run out.
  useEffect(() => {
    if (!props.ready || surface === null) return;
    const remaining = MIN_VISIBLE_MS - (Date.now() - surface.shownAt);
    const timer = setTimeout(runExit, Math.max(0, remaining));
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `runExit` is rebuilt every render; the exit is timed off `ready` and `surface` alone
  }, [props.ready, surface]);

  return (
    <Animated.View
      onLayout={handleLayout}
      // The screens underneath are already mounted, and their buttons live.
      onStartShouldSetResponder={() => true}
      style={[
        StyleSheet.absoluteFill,
        styles.center,
        { backgroundColor: exiting ? "transparent" : colors.background },
        curtainStyle,
      ]}
    >
      <SplashIris
        width={width}
        height={height}
        center={markCenter}
        progress={iris}
        color={colors.background}
      />
      <SplashLockup
        width={SPLASH_LOGO_WIDTH}
        colors={colors}
        draw={draw}
        pop={pop}
        exit={exit}
      />
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center", zIndex: 100 },
});
