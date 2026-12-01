import {
  CircleCheck,
  FileQuestion,
  FolderPlus,
  Inbox,
  Lock,
  Search,
  SearchX,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react-native";
import { useEffect, type ReactNode } from "react";
import { useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  Keyframe,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import {
  MotifDots,
  MotifShape,
  type EmptyStateMotif,
} from "@/components/ui/empty-state-motifs";
import { _Text } from "@/components/ui/text";
import { useThemeColor, type ColorToken } from "@/hooks/use-theme-color";
import { cn } from "@/lib/cn";

/**
 * Why there is nothing to show; it picks the icon and its colour.
 *
 * - `first-use`: nothing exists yet, and this person can make the first.
 * - `base`: empty, but not an invitation to create.
 * - `no-results`: a search or a filter emptied a list that has data.
 * - `error`: loading failed.
 * - `no-access`: the person may not see this.
 * - `not-found`: what the link names doesn't exist.
 * - `all-clear`: empty is the good outcome, nothing waits.
 * - `prompt`: the screen waits for input before it can show anything.
 */
export type EmptyStateVariant =
  | "base"
  | "first-use"
  | "no-results"
  | "error"
  | "no-access"
  | "not-found"
  | "all-clear"
  | "prompt";

/**
 * `page`: the empty state is all the screen shows. `default`: inside a card
 * or a section. `inline`: one row, with no description and no drawing.
 */
export type EmptyStateSize = "page" | "default" | "inline";

const VARIANTS: Record<
  EmptyStateVariant,
  { icon: LucideIcon; tone: ColorToken }
> = {
  base: { icon: Inbox, tone: "--primary" },
  "first-use": { icon: FolderPlus, tone: "--primary" },
  "no-results": { icon: SearchX, tone: "--muted-foreground" },
  error: { icon: TriangleAlert, tone: "--destructive" },
  "no-access": { icon: Lock, tone: "--muted-foreground" },
  "not-found": { icon: FileQuestion, tone: "--muted-foreground" },
  "all-clear": { icon: CircleCheck, tone: "--success" },
  prompt: { icon: Search, tone: "--primary" },
};

/** `dots` is how far the grid reaches past the circle or the drawing. */
const SIZES = {
  page: {
    gap: 14,
    circle: 72,
    icon: 28,
    motif: 240,
    dots: { plain: [96, 40], motif: [24, 40] },
    title: "text-lg text-foreground",
    description: "text-sm",
  },
  default: {
    gap: 12,
    circle: 56,
    icon: 24,
    motif: 187,
    dots: { plain: [72, 32], motif: [20, 32] },
    title: "text-base text-foreground/70",
    description: "text-[13px]",
  },
} as const;

/** The circle arrives first: it fades in and settles to its size, no bounce. */
const APPEAR = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.9 }] },
  100: {
    opacity: 1,
    transform: [{ scale: 1 }],
    easing: Easing.out(Easing.cubic),
  },
}).duration(320);

/**
 * Then the drawing comes out from behind it, to both sides at once: it is
 * one picture with the circle in its middle, so widening it from the middle
 * sends each half its own way.
 */
const FLY_OUT = new Keyframe({
  0: { opacity: 0, transform: [{ scaleX: 0.55 }] },
  100: {
    opacity: 1,
    transform: [{ scaleX: 1 }],
    easing: Easing.out(Easing.cubic),
  },
})
  .delay(220)
  .duration(650);

/**
 * What keeps the state alive while it stands: the circle floats a little, and
 * the drawing behind it drifts the other way, slower. Nothing moves for
 * someone who asked the system for less motion.
 */
const useIdleMotion = () => {
  const reduced = useReducedMotion();
  const phase = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    phase.value = withDelay(
      1200,
      withRepeat(
        withTiming(1, { duration: 3600, easing: Easing.inOut(Easing.sin) }),
        -1,
        true,
      ),
    );
  }, [phase, reduced]);
  const float = useAnimatedStyle(() => ({
    transform: [{ translateY: -2 * phase.value }],
  }));
  const drift = useAnimatedStyle(() => ({
    transform: [
      { translateY: 1.5 * phase.value },
      { scale: 1 + 0.012 * phase.value },
    ],
  }));
  return { float, drift };
};

type Props = {
  /** The state in a few words, with no full stop. */
  title: string;
  /** A sentence or two on what can be done, or why it is empty. */
  description?: string;
  variant?: EmptyStateVariant;
  size?: EmptyStateSize;
  /** In place of the variant's icon; the colour stays the variant's. */
  icon?: LucideIcon;
  /** The drawing beside the circle, from the screen's own area or `generic`. */
  motif?: EmptyStateMotif;
  /** Buttons under the text: two at most. */
  children?: ReactNode;
};

/**
 * What a screen shows when it has nothing to show, as the Kloki web app
 * draws it (`apps/users/docs/empty-states.md`): a Lucide icon in a circle
 * toned by the variant, on a dotted grid, with a title, a description and
 * up to two actions. There is one; a list never writes its own.
 * It arrives (the circle fades in, the drawing comes out from behind it to
 * both sides, the words follow) and then keeps moving slightly, so an empty screen doesn't look stuck.
 *
 * At `page` it is for a list's `ListEmptyComponent`. A list under a large
 * title can't centre its content by growing (it would be centred in the whole
 * screen, header included), so the height is a share of the window's instead:
 * what is left between the header and the tab bar.
 */
export const EmptyState = (props: Props) => {
  const { height } = useWindowDimensions();
  const variant = VARIANTS[props.variant ?? "base"];
  const tone = useThemeColor(variant.tone);
  const card = useThemeColor("--card");
  const foreground = useThemeColor("--foreground");
  const Icon = props.icon ?? variant.icon;
  const size = props.size ?? "page";
  const { float, drift } = useIdleMotion();

  if (size === "inline") {
    return (
      <View className="min-h-7 flex-row items-start gap-2 px-screen py-3">
        <Icon size={16} color={tone} style={{ marginTop: 2 }} />
        <_Text variant="muted" className="flex-1 font-medium">
          {props.title}
        </_Text>
        {props.children}
      </View>
    );
  }

  const s = SIZES[size];
  const box = props.motif
    ? { width: s.motif, height: (s.motif * 72) / 240 }
    : { width: s.circle, height: s.circle };
  const [reachX, reachY] = s.dots[props.motif ? "motif" : "plain"];

  return (
    <View
      className="items-center justify-center px-screen"
      style={{
        gap: s.gap,
        minHeight: size === "page" ? height * 0.62 : undefined,
        paddingVertical: size === "page" ? 0 : 24,
      }}
    >
      <View className="items-center justify-center" style={box}>
        <Animated.View
          entering={FadeIn.duration(600)}
          className="absolute items-center justify-center"
        >
          <MotifDots
            width={box.width + reachX * 2}
            height={box.height + reachY * 2}
            color={foreground}
            plain={!props.motif}
          />
        </Animated.View>
        {props.motif ? (
          // Arriving and drifting are two views: one animation of a view's
          // transform would overwrite the other.
          <Animated.View entering={FLY_OUT} className="absolute" style={box}>
            <Animated.View
              className="items-center justify-center"
              style={[box, drift]}
            >
              <MotifShape
                motif={props.motif}
                width={s.motif}
                tone={tone}
                card={card}
              />
            </Animated.View>
          </Animated.View>
        ) : null}
        {/* The card's colour rings the circle; the tone stays inside it. */}
        <Animated.View entering={APPEAR}>
          <Animated.View
            className="items-center justify-center overflow-hidden rounded-full"
            style={[
              {
                width: s.circle,
                height: s.circle,
                borderWidth: 4,
                borderColor: card,
                backgroundColor: card,
              },
              float,
            ]}
          >
            <View
              className="absolute inset-0"
              style={{ backgroundColor: tone, opacity: 0.14 }}
            />
            <Icon size={s.icon} color={tone} strokeWidth={2} />
          </Animated.View>
        </Animated.View>
      </View>
      <Animated.View
        entering={FadeInDown.delay(300).duration(420)}
        className="max-w-[360px] items-center gap-1"
      >
        <_Text
          className={cn("text-center font-semibold leading-snug", s.title)}
        >
          {props.title}
        </_Text>
        {props.description ? (
          <_Text
            variant="muted"
            className={cn("text-center leading-relaxed", s.description)}
          >
            {props.description}
          </_Text>
        ) : null}
      </Animated.View>
      {props.children ? (
        <View className="mt-1 flex-row flex-wrap justify-center gap-2">
          {props.children}
        </View>
      ) : null}
    </View>
  );
};
