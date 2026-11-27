import { Text as RNText, type TextProps, type TextStyle } from "react-native";

import { cn } from "@/lib/cn";
import { FONT_FAMILY } from "@/lib/fonts";

/**
 * React Native's `Text`, in Kloki's typeface.
 *
 * Everything that draws words goes through here, and that is the whole job: it
 * adds `fontFamily` and forwards the rest untouched. There is no variant, no
 * default size and no default colour, so it is a drop-in for the react-native
 * import it replaces — a screen that was setting its own `fontSize` keeps
 * setting it, and nothing shifts except the face it is set in.
 *
 * It exists because React 19 took away the two ways an app used to set a
 * default font once: `Text.defaultProps` is gone for function components, and
 * RN 0.86's `Text` is a plain function with no `.render` to wrap. A shim at the
 * import is what is left, and it is honest — `import { Text } from
 * "@/components/ui/text"` says at the top of every file which `Text` this is.
 *
 * Prefer `_Text` below for anything that is ordinary prose. This is for the
 * places that really do measure their own type: the widget grid, the charts.
 */
// Raleway draws old-style figures by default: digits that rise and drop like
// lowercase letters, so "Pet 13" and "9–17" look set in a different face from
// the words around them. Lining figures sit on the cap height like capitals.
// Anything that sets its own `fontVariant` (tabular figures) must keep
// "lining-nums" in the list, because a style replaces the array, never merges.
const FACE: TextStyle = {
  fontFamily: FONT_FAMILY,
  fontVariant: ["lining-nums"],
};

export const Text = (props: TextProps) => (
  <RNText {...props} style={[FACE, props.style]} />
);

type Variant =
  | "display"
  | "metric"
  | "title"
  | "heading"
  | "subheading"
  | "body"
  | "muted"
  | "label"
  | "caption"
  | "strong"
  | "eyebrow"
  | "overline"
  | "destructive";

type Props = TextProps & {
  variant?: Variant;
};

const classNameByVariant: Record<Variant, string> = {
  display: "text-3xl font-bold text-foreground",
  // A figure that is the whole point of the screen it sits on: the amount being
  // entered, the total to be paid out. Pair it with a tabular-nums style so the
  // digits stop dancing as they change.
  metric: "text-4xl font-extrabold tracking-tight text-foreground",
  title: "text-xl font-bold text-foreground",
  heading: "text-lg font-semibold text-foreground",
  subheading: "text-base font-semibold text-foreground",
  body: "text-base text-foreground",
  muted: "text-sm text-muted-foreground",
  label: "text-sm font-medium text-foreground",
  // A name or a title inside a row: label size at heading weight.
  strong: "text-sm font-semibold text-foreground",
  caption: "text-xs font-medium text-muted-foreground",
  eyebrow: "text-xs font-semibold uppercase tracking-widest text-primary",
  // `eyebrow`'s quiet twin: same shape, muted instead of primary, for labels
  // that mark a boundary rather than announce a section (e.g. an "or" divider).
  overline:
    "text-xs font-semibold uppercase tracking-widest text-muted-foreground",
  destructive: "text-sm text-destructive",
};

// Renders `RNText` rather than the shim above so the className path is exactly
// what it was before Raleway arrived: NativeWind resolves a class list on the
// element it has interop for, and putting a plain function component in between
// is not a thing to find out about in production.
export const _Text = (props: Props) => {
  const variant = props.variant ?? "body";

  return (
    <RNText
      {...props}
      className={cn(classNameByVariant[variant], props.className)}
      style={[FACE, props.style]}
    />
  );
};
