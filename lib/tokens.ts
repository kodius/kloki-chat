/**
 * The Kloki palette, in hex.
 *
 * `global.css` is where a colour is DECLARED and this file is where the same
 * colour is READ by code that cannot go through a class name — an SVG fill, an
 * animated `interpolateColor`, a native shadow, a `backgroundColor` in a plain
 * style object. Before it existed those call sites wrote the hex out by hand,
 * and seventeen files had drifted: a zone painted in an indigo that was not the
 * logotype's, widget cards in a teal and a purple that are in no Kloki palette
 * at all, and four different greys standing in for `--neutral-400`.
 *
 * Every value below is the hsl() in `global.css` converted to hex, nothing else.
 * `pnpm check:tokens` re-does that conversion and fails on any disagreement, so
 * the two files cannot drift again without CI saying so.
 *
 * Reach for `useThemeColor` instead when the surface follows the device theme.
 * This file is what that hook is built out of, and what the few screens that
 * commit to one look (the immersive zone, the dashboard cards) read directly.
 */

export type Stop =
  50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 950;

export type Mode = "light" | "dark";

export const PALETTE = {
  light: {
    base: {
      50: "#F8F8F8",
      100: "#F2F2F2",
      200: "#EDEDED",
    },
    neutral: {
      50: "#F8F8F8",
      100: "#ECECEC",
      200: "#D3D3D3",
      300: "#A1A1A1",
      400: "#828282",
      500: "#636363",
      600: "#454545",
      700: "#252525",
      800: "#1A1A1A",
      900: "#0D0D0D",
      950: "#050505",
    },
    primary: {
      50: "#E3E6F8",
      100: "#D7DAF4",
      200: "#BABFED",
      300: "#A2A6E7",
      400: "#8687DF",
      500: "#706ED9",
      600: "#5B55D2",
      700: "#493DCC",
      800: "#2A258D",
      900: "#131245",
      950: "#0A0A24",
    },
    danger: {
      50: "#FBE8E8",
      100: "#F9DDDD",
      200: "#FFB4B4",
      300: "#EE9696",
      400: "#E76E6E",
      500: "#E24B4B",
      600: "#DC2828",
      700: "#A71B1B",
      800: "#721313",
      900: "#390909",
      950: "#1A0404",
    },
    success: {
      50: "#DEFCE9",
      100: "#DEFCE9",
      200: "#BBF7D0",
      300: "#DEFCE9",
      400: "#A5DD9B",
      500: "#79CF6A",
      600: "#84C679",
      700: "#6FC460",
      800: "#5FB250",
      900: "#307722",
      950: "#254220",
    },
    orange: {
      50: "#FFF6EB",
      100: "#FFEACC",
      200: "#FFD7A3",
      300: "#FFC87A",
      400: "#FFBF6B",
      500: "#FB9B2D",
      600: "#EF7A06",
      700: "#CE6109",
      800: "#A3470A",
      900: "#7D360C",
      950: "#4B1D07",
    },
    yellow: {
      50: "#FFFAEB",
      100: "#FEF3DA",
      200: "#FDECB9",
      300: "#FBE6A7",
      400: "#FCDD94",
      500: "#F5C747",
      600: "#F2B10D",
      700: "#C0870C",
      800: "#97660C",
      900: "#6F4B0B",
      950: "#452D08",
    },
    amber: {
      50: "#FFFBEB",
      100: "#FEF3C8",
      200: "#FDE68B",
      300: "#FCD44F",
      400: "#FBBD23",
      500: "#F59F0A",
      600: "#DB7706",
      700: "#B35309",
      800: "#91400D",
      900: "#76350F",
      950: "#451A03",
    },
    violet: {
      50: "#F7F3FC",
      100: "#F0E7F9",
      200: "#E0D0F1",
      300: "#CCB1E7",
      400: "#A679D2",
      500: "#945EC9",
      600: "#8040BF",
      700: "#6E35A7",
      800: "#572886",
      900: "#381958",
      950: "#210E34",
    },
    slate: {
      50: "#F3F4F6",
      100: "#E7E9EE",
      200: "#D0D4DC",
      300: "#AEB4C2",
      400: "#8992A9",
      500: "#737E96",
      600: "#5E6982",
      700: "#515B70",
      800: "#434C60",
      900: "#353D50",
      950: "#202532",
    },
    blue: {
      50: "#E7F3FE",
      100: "#D8ECFD",
      200: "#CDE5F9",
      300: "#BBDEFB",
      400: "#A2CFF3",
      500: "#90CAF9",
      600: "#53A8E5",
      700: "#288CCF",
      800: "#137EC1",
      900: "#0070B1",
      950: "#003761",
    },
  },
  dark: {
    base: {
      50: "#212121",
      100: "#121212",
      200: "#EDEDED",
    },
    neutral: {
      50: "#383838",
      100: "#383838",
      200: "#454545",
      300: "#A1A1A1",
      400: "#D4D4D4",
      500: "#F7F7F7",
      600: "#F7F7F7",
      700: "#F7F7F7",
      800: "#1A1A1A",
      900: "#0D0D0D",
      950: "#050505",
    },
    primary: {
      50: "#232334",
      100: "#706ED8",
      200: "#8688DF",
      300: "#A2A5E7",
      400: "#8688DF",
      500: "#706ED8",
      600: "#BABFED",
      700: "#BABFED",
      800: "#BABFED",
      900: "#706ED8",
      950: "#0A0A24",
    },
    danger: {
      50: "#383838",
      100: "#EE9696",
      200: "#E76E6E",
      300: "#EE9696",
      400: "#E76E6E",
      500: "#E24B4B",
      600: "#DC2828",
      700: "#A71B1B",
      800: "#711313",
      900: "#390909",
      950: "#1A0404",
    },
    success: {
      50: "#383838",
      100: "#BBF7D0",
      200: "#2EB88A",
      300: "#31D8A0",
      400: "#2EB88A",
      500: "#78CE69",
      600: "#86C67B",
      700: "#6EC45F",
      800: "#2EB88A",
      900: "#307722",
      950: "#25411F",
    },
    orange: {
      50: "#383838",
      100: "#FFBF6B",
      200: "#FFD494",
      300: "#FFC870",
      400: "#EAAB53",
      500: "#EAAB53",
      600: "#DD9308",
      700: "#E08E00",
      800: "#D18100",
      900: "#A36500",
      950: "#503307",
    },
    yellow: {
      50: "#383838",
      100: "#EDB826",
      200: "#D1A000",
      300: "#D1A000",
      400: "#D1A000",
      500: "#D1BD7A",
      600: "#AA9964",
      700: "#867850",
      800: "#62593C",
      900: "#413B2A",
      950: "#242119",
    },
    amber: {
      50: "#383838",
      100: "#FCD44F",
      200: "#FBBD23",
      300: "#FCD44F",
      400: "#FBBD23",
      500: "#F59F0A",
      600: "#DB7706",
      700: "#B35309",
      800: "#91400D",
      900: "#76350F",
      950: "#451A03",
    },
    violet: {
      50: "#383838",
      100: "#A679D2",
      200: "#CCB1E7",
      300: "#B894DB",
      400: "#9E72CA",
      500: "#945EC9",
      600: "#8040BF",
      700: "#6E35A7",
      800: "#572886",
      900: "#381958",
      950: "#210E34",
    },
    slate: {
      50: "#303540",
      100: "#303540",
      200: "#3B414E",
      300: "#939BAE",
      400: "#CDD1DB",
      500: "#F6F7F9",
      600: "#F6F7F9",
      700: "#F6F7F9",
      800: "#15181E",
      900: "#0A0C0F",
      950: "#040506",
    },
    blue: {
      50: "#90CAF9",
      100: "#D8ECFD",
      200: "#CDE5F9",
      300: "#52A8E5",
      400: "#A0CEF3",
      500: "#1380C3",
      600: "#52A8E5",
      700: "#278BCE",
      800: "#1380C3",
      900: "#0071B3",
      950: "#003761",
    },
  },
} as const;

/**
 * The light scales, unpacked.
 *
 * Named exports rather than `PALETTE.light.primary[700]` at every call site,
 * because the surfaces that read hex directly are the ones that do not follow
 * the theme, so `light` is the only half they ever want and repeating the word
 * says nothing.
 */
export const {
  base: BASE,
  neutral: NEUTRAL,
  primary: PRIMARY,
  danger: DANGER,
  success: SUCCESS,
  orange: ORANGE,
  yellow: YELLOW,
  amber: AMBER,
  blue: BLUE,
  violet: VIOLET,
  slate: SLATE,
} = PALETTE.light;

/** The semantic tokens, per mode. `useThemeColor` reads this. */
export const SEMANTIC = {
  light: {
    background: "#F5F4FA",
    foreground: "#17153A",
    card: "#FFFFFF",
    "card-foreground": "#17153A",
    popover: "#F8F8F8",
    "popover-foreground": "#252525",
    primary: "#493DCC",
    "primary-foreground": "#F8F8F8",
    secondary: "#252525",
    "secondary-foreground": "#F8F8F8",
    muted: "#F1F0F8",
    // neutral-500; see `--muted-foreground` in global.css for why not -400.
    "muted-foreground": "#625F80",
    accent: "#E3E6F8",
    "accent-foreground": "#2A258D",
    destructive: "#DC2828",
    "destructive-foreground": "#F8F8F8",
    border: "#DEDBF0",
    input: "#A1A1A1",
    ring: "#252525",
    logo: "#493DCC",
  },
  // The app has no dark mode: nothing ever applies the `.dark` class, and
  // switching the device to night changes not one pixel. This half is kept
  // because `useThemeColor` is typed around both modes and has always carried
  // these values; `card` is the one entry with no `.dark` declaration behind it,
  // because `global.css` never had one either.
  dark: {
    background: "#212121",
    foreground: "#F7F7F7",
    card: "#2E2E2E",
    "card-foreground": "#F7F7F7",
    popover: "#383838",
    "popover-foreground": "#F7F7F7",
    primary: "#706ED8",
    "primary-foreground": "#F7F7F7",
    secondary: "#F7F7F7",
    "secondary-foreground": "#212121",
    muted: "#636363",
    "muted-foreground": "#A6A6A6",
    accent: "#383838",
    "accent-foreground": "#E2E6F8",
    destructive: "#E76E6E",
    "destructive-foreground": "#F7F7F7",
    border: "#636363",
    input: "#A1A1A1",
    ring: "#262626",
    logo: "#F7F7F7",
  },
} as const;

/**
 * Paper. `--card` in the light theme, and the one colour that is a literal
 * rather than a stop: a card is white, not `neutral-0`.
 */
export const WHITE = "#FFFFFF";

/**
 * `--spacing-screen` (1.5rem), for the few places that must style it inline: a
 * horizontal scroll bleeding to the screen edge. On Android NativeWind drops
 * the negative `-mx-screen`, and the row stops short of both edges.
 */
export const SCREEN_GUTTER = 24;

/** Ink at a fraction of its strength, for a hierarchy drawn out of one colour.
 *
 *  Both notations this codebase carries are handled: the scales above are hex,
 *  and a few call sites still pass an `hsl()` string through. */
export const fade = (colour: string, strength: number): string => {
  const hsl = /hsl\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%\s*\)/.exec(
    colour,
  );
  if (hsl) return `hsla(${hsl[1]}, ${hsl[2]}%, ${hsl[3]}%, ${strength})`;

  const hex = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(colour);
  if (!hex) return colour;
  const [red, green, blue] = hex.slice(1).map((part) => parseInt(part, 16));
  return `rgba(${red}, ${green}, ${blue}, ${strength})`;
};

/** White at a fraction of its strength: every scrim, glass face and hairline
 *  drawn on a saturated ground. An opacity, not a hue, which is why it is a
 *  helper and not a token. */
export const onDark = (strength: number): string =>
  `rgba(255, 255, 255, ${strength})`;

/** Black at a fraction of its strength: a well sunk into a surface, a ripple,
 *  a shadow that is not a token. */
export const onLight = (strength: number): string =>
  `rgba(0, 0, 0, ${strength})`;
