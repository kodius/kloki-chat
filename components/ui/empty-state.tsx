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
import type { ReactNode } from "react";
import { useWindowDimensions, View } from "react-native";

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
        <MotifDots
          width={box.width + reachX * 2}
          height={box.height + reachY * 2}
          color={foreground}
          plain={!props.motif}
        />
        {props.motif ? (
          <MotifShape
            motif={props.motif}
            width={s.motif}
            tone={tone}
            card={card}
          />
        ) : null}
        {/* The card's colour rings the circle; the tone stays inside it. */}
        <View
          className="items-center justify-center overflow-hidden rounded-full"
          style={{
            width: s.circle,
            height: s.circle,
            borderWidth: 4,
            borderColor: card,
            backgroundColor: card,
          }}
        >
          <View
            className="absolute inset-0"
            style={{ backgroundColor: tone, opacity: 0.14 }}
          />
          <Icon size={s.icon} color={tone} strokeWidth={2} />
        </View>
      </View>
      <View className="max-w-[360px] items-center gap-1">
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
      </View>
      {props.children ? (
        <View className="mt-1 flex-row flex-wrap justify-center gap-2">
          {props.children}
        </View>
      ) : null}
    </View>
  );
};
