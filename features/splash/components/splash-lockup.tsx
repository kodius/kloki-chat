import { StyleSheet, View } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
  type SharedValue,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import {
  LOGO_ASPECT,
  LOGO_VIEWBOX,
  MARK_ORIGIN_X,
  MARK_ORIGIN_Y,
  RING_PATH,
  TICK_LENGTH,
  TICK_PATH,
  TICK_WIDTH,
  WORDMARK_PATHS,
  type SplashColors,
} from "@/features/splash/helpers/splash-geometry";

type Props = {
  width: number;
  colors: SplashColors;
  /** 0 to 1: how much of the checkmark is drawn. */
  draw: SharedValue<number>;
  /** 0 to 1 to 0: the ring's one beat as the checkmark lands. */
  pop: SharedValue<number>;
  /** 0 to 1 over the whole exit; the three layers leave at different points. */
  exit: SharedValue<number>;
};

// The stroke itself is what draws, so an SVG prop is animated, not a style.
const AnimatedPath = Animated.createAnimatedComponent(Path);

const RING_POP = 0.09;

// Shares of the exit: the word goes first, the checkmark after it, and the
// ring last, being what the opening comes out of.
const WORD_FADE = [0, 0.2] as const;
const TICK_FADE = [0.12, 0.3] as const;
const RING_FADE = [0.26, 0.51] as const;

/**
 * The logotype in three layers: the word, the ring, and the checkmark. Each
 * is an `Svg` of its own, because each leaves at its own moment and a view's
 * opacity is cheaper to animate than an SVG group's.
 */
export const SplashLockup = (props: Props) => {
  const { width, colors, draw, pop, exit } = props;
  const height = width / LOGO_ASPECT;

  // The ring grows around the middle of the "o", not of the word. In points:
  // a percentage with decimals doesn't parse as a transform origin.
  const markOrigin = {
    transformOrigin: [width * MARK_ORIGIN_X, height * MARK_ORIGIN_Y, 0],
  };

  const wordStyle = useAnimatedStyle(() => ({
    opacity: interpolate(exit.value, WORD_FADE, [1, 0], Extrapolation.CLAMP),
  }));
  const ringStyle = useAnimatedStyle(() => ({
    opacity: interpolate(exit.value, RING_FADE, [1, 0], Extrapolation.CLAMP),
    transform: [{ scale: 1 + RING_POP * pop.value }],
  }));
  const tickStyle = useAnimatedStyle(() => ({
    opacity: interpolate(exit.value, TICK_FADE, [1, 0], Extrapolation.CLAMP),
  }));
  const tickProps = useAnimatedProps(() => ({
    strokeDashoffset: TICK_LENGTH * (1 - draw.value),
  }));

  return (
    <View style={{ width, height }} pointerEvents="none">
      <Animated.View style={[StyleSheet.absoluteFill, wordStyle]}>
        <Svg width={width} height={height} viewBox={LOGO_VIEWBOX}>
          {WORDMARK_PATHS.map((path) => (
            <Path key={path} d={path} fill={colors.ink} />
          ))}
        </Svg>
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, markOrigin, ringStyle]}>
        <Svg width={width} height={height} viewBox={LOGO_VIEWBOX}>
          <Path d={RING_PATH} fill={colors.ring} />
        </Svg>
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, tickStyle]}>
        <Svg width={width} height={height} viewBox={LOGO_VIEWBOX}>
          <AnimatedPath
            d={TICK_PATH}
            fill="none"
            stroke={colors.ink}
            strokeWidth={TICK_WIDTH}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={TICK_LENGTH}
            animatedProps={tickProps}
          />
        </Svg>
      </Animated.View>
    </View>
  );
};
