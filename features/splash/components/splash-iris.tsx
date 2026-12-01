import { StyleSheet } from "react-native";
import Animated, {
  useAnimatedProps,
  type SharedValue,
} from "react-native-reanimated";
import Svg, { Circle, Defs, Mask, Rect } from "react-native-svg";

type Props = {
  width: number;
  height: number;
  /** Where the hole opens: the middle of the "o". */
  center: { x: number; y: number };
  /** 0 is a solid plane, 1 a hole wider than the screen. */
  progress: SharedValue<number>;
  color: string;
};

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// Enough to clear the soft edge once the hole is past the far corner.
const OVERSHOOT = 4;

/**
 * The splash's own plane, with a hole that opens out of the logo's "o".
 *
 * A masked rectangle, not a view that fades: the app is already drawn
 * underneath, and this is the sheet being opened to let it through. The hole
 * starts at nothing, not at the ring's own hole, or the inside of the "o"
 * would show the app while the checkmark is still being drawn.
 */
export const SplashIris = (props: Props) => {
  // Taken out of `props` before the worklet, which would otherwise carry the
  // whole object over to the UI thread.
  const { width, height, progress } = props;
  const { x, y } = props.center;

  // To the far corner from the hole, which isn't in the middle of the screen.
  const coverRadius =
    Math.max(
      Math.hypot(x, y),
      Math.hypot(width - x, y),
      Math.hypot(x, height - y),
      Math.hypot(width - x, height - y),
    ) + OVERSHOOT;

  const holeProps = useAnimatedProps(() => ({
    r: coverRadius * progress.value,
  }));

  return (
    <Svg style={StyleSheet.absoluteFill} width={width} height={height}>
      <Defs>
        <Mask
          id="kloki-splash-iris"
          maskUnits="userSpaceOnUse"
          x={0}
          y={0}
          width={width}
          height={height}
        >
          {/* Not colours: a mask reads white as "keep" and black as "cut". */}
          <Rect x={0} y={0} width={width} height={height} fill="#FFFFFF" />
          <AnimatedCircle
            cx={x}
            cy={y}
            r={0}
            fill="#000000"
            animatedProps={holeProps}
          />
        </Mask>
      </Defs>
      <Rect
        x={0}
        y={0}
        width={width}
        height={height}
        fill={props.color}
        mask="url(#kloki-splash-iris)"
      />
    </Svg>
  );
};
