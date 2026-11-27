import type { useThemeColor } from "@/hooks/use-theme-color";
import { DANGER, PRIMARY, WHITE } from "@/lib/tokens";

export type ButtonVariant =
  | "primary"
  | "soft"
  | "secondary"
  | "destructive"
  | "outline"
  | "ghost"
  | "ghost-destructive"
  | "link"
  // The three glass variants exist for the dashboard's immersive zone, which
  // pins a dark ground of its own. `card`-backed variants disappear on it, so
  // these are translucent white instead. `glass_solid` is the one filled button
  // that zone ever shows, for its single primary action.
  | "glass"
  | "glass_danger"
  | "glass_solid";
export type ButtonSize =
  "default" | "lg" | "sm" | "icon" | "icon_circle" | "inline";

// The one and only destructive look: a card-shell pill with red label/icon.
// There is no filled-red button — destructive actions are always this style.
//
// `outline` is the quietest labeled button: no fill, no shadow, just a hairline.
// It exists so a screen with several actions can hold one filled button and
// still offer the rest at a visibly lower rank (see the login screen).
export const variantContainerClass: Record<ButtonVariant, string> = {
  primary: "bg-primary shadow-1",
  // Primary's quieter sibling, for a second rank of action beside filled ones:
  // "Otvori" on a decision card, where only approving is filled.
  soft: "bg-primary-50",
  secondary: "bg-card shadow-1",
  destructive: "bg-card shadow-1",
  outline: "border border-border",
  ghost: "",
  "ghost-destructive": "",
  link: "",
  glass: "bg-white/[0.13] border border-white/[0.16]",
  glass_danger: "bg-white/[0.13] border border-white/[0.16]",
  glass_solid: "bg-white",
};

export const sizeContainerClass: Record<ButtonSize, string> = {
  // Every labeled action: a 56 pt pill. It was a 48 pt rounded rectangle beside
  // a separate `hero` pill, and a client asked why some buttons were big and
  // round and others not (2026-11-19). Now there is one shape.
  default: "h-14 flex-row items-center justify-center gap-2 rounded-full px-5",
  // Sign-in row on the login screen. It exists because of a constraint we do not
  // control: Apple's native Sign in with Apple button scales its own title to
  // roughly 43% of its height (~20pt at h-14) and offers no way to set it, so the
  // buttons standing next to it have to meet it there or the row looks mismatched.
  lg: "h-14 flex-row items-center justify-center gap-2 rounded-full px-5",
  // The compact labeled pill, for an action that sits inside a row someone
  // else owns ("Odobri" on a decision card, "Spremi" in a modal's bar). Still
  // 44 pt: Apple's minimum target, and the floor for every button here. It was
  // 32 once, and a client found the actions too small to hit (2026-11-19).
  sm: "h-11 flex-row items-center justify-center gap-1.5 rounded-full px-4",
  // The one icon button. 44 pt like `sm`: there used to be a 32 pt `icon_sm`
  // beside it, and every trash can and ✕ in a row was a near miss.
  icon: "h-11 w-11 items-center justify-center rounded-xl",
  // Round icon button for the immersive zone, where every shape is a pill.
  icon_circle: "h-11 w-11 items-center justify-center rounded-full",
  // Padding-free row for links that sit inside a header or a text line, where a
  // button's own box would push the layout around ("Vidi sve >"). The box is
  // only as tall as the text, so `_Button` gives it `INLINE_HIT_SLOP`.
  inline: "flex-row items-center justify-center gap-0.5",
};

// An inline link is ~17 pt of text; the slop takes the target to 44 pt
// without moving a pixel of layout. Owned here, so no caller adds its own.
// Kept narrow sideways: inline links often stand next to each other.
export const INLINE_HIT_SLOP = { top: 14, bottom: 14, left: 6, right: 6 };

// Only `lg` and `sm` depart from the variant's own label size; everything else
// leaves the variant in charge.
export const sizeTextClass: Record<ButtonSize, string> = {
  default: "",
  lg: "text-xl",
  sm: "text-[15px]",
  icon: "",
  icon_circle: "",
  inline: "",
};

export const ICON_SIZE_BY_SIZE: Record<ButtonSize, number> = {
  default: 18,
  inline: 14,
  // Scaled up with the label so the Google mark does not look lost beside 20pt text.
  lg: 20,
  sm: 16,
  icon: 20,
  icon_circle: 20,
};

export const variantTextClass: Record<ButtonVariant, string> = {
  primary: "text-base font-semibold text-primary-foreground",
  soft: "text-base font-semibold text-primary",
  secondary: "text-base font-semibold text-foreground",
  destructive: "text-base font-semibold text-destructive",
  outline: "text-base font-semibold text-foreground",
  ghost: "text-base font-semibold text-foreground",
  "ghost-destructive": "text-base font-semibold text-destructive",
  link: "text-center text-sm text-primary",
  glass: "text-base font-semibold text-white",
  glass_danger: "text-base font-semibold text-danger-200",
  glass_solid: "text-base font-semibold text-primary-900",
};

export const variantIconColorToken: Record<
  ButtonVariant,
  Parameters<typeof useThemeColor>[0]
> = {
  primary: "--primary-foreground",
  soft: "--primary",
  secondary: "--foreground",
  destructive: "--destructive",
  outline: "--foreground",
  ghost: "--foreground",
  "ghost-destructive": "--destructive",
  link: "--primary",
  glass: "--foreground",
  glass_danger: "--foreground",
  glass_solid: "--foreground",
};

// The glass variants sit on a ground the theme knows nothing about — the
// immersive zone's indigo — so their icon colour is pinned rather than read
// through `useThemeColor`. Pinned to stops all the same: the two that were
// literals, #FFB3B3 and #1A1554, were a digit off `danger-200` and a nudge off
// `primary-900` and belonged to no scale.
export const variantIconColorLiteral: Partial<Record<ButtonVariant, string>> = {
  glass: WHITE,
  glass_danger: DANGER[200],
  glass_solid: PRIMARY[900],
};

export const ICON_STROKE_WIDTH = 1.5;
export const PRESS_SCALE = 0.98;
export const PRESS_IN_DURATION = 120;
export const PRESS_OUT_DURATION = 180;
