import { NEUTRAL, PRIMARY, WHITE } from "@/lib/tokens";

/**
 * The Kloki logotype in pieces, so the splash can move them one by one, as
 * Kloki GO's splash does: the two apps open the same way.
 *
 * Every number is in the logo's own 115×40 coordinates (the SVG the native
 * splash's `splash-wordmark.png` was made from). Nothing is redrawn.
 */
export const LOGO_VIEWBOX = "0 0 115 40";
const LOGO_WIDTH_UNITS = 115;
const LOGO_HEIGHT_UNITS = 40;
export const LOGO_ASPECT = LOGO_WIDTH_UNITS / LOGO_HEIGHT_UNITS;

/** k, l, k, the stem of the i, and its dot. The "o" is the mark, below. */
export const WORDMARK_PATHS = [
  "M17.5743 38.2948L10.7588 27.7956L7.96768 30.6841V38.2948H0V1.94531H7.96768V23.0085L16.7792 12.1524H25.2337L15.8218 23.398L26.0288 38.2786H17.5743V38.2948Z",
  "M28.7223 1.94531H36.69V28.9802C36.69 30.9762 37.5338 31.9661 39.2214 31.9661C39.6271 31.9661 40.0653 31.9012 40.5359 31.7876C41.0227 31.674 41.4608 31.4955 41.8503 31.2683L42.8888 37.24C41.899 37.7106 40.7468 38.0676 39.4486 38.3273C38.1504 38.5869 36.9496 38.7167 35.8137 38.7167C33.5256 38.7167 31.7568 38.1163 30.5398 36.9317C29.3065 35.7309 28.7061 34.0108 28.7061 31.7551V1.94531H28.7223Z",
  "M94.4278 38.2948L87.6123 27.7956L84.8212 30.6841V38.2948H76.8535V1.94531H84.8212V23.0085L93.6327 12.1524H102.087L92.6753 23.398L102.882 38.2786H94.4278V38.2948Z",
  "M105.674 38.2948V12.1523H113.642V38.2948H105.674Z",
  "M104.992 4.67351C104.992 1.99598 107.037 0 109.714 0C112.441 0 114.501 1.99598 114.501 4.67351C114.501 7.39972 112.457 9.39569 109.714 9.39569C107.053 9.39569 104.992 7.39972 104.992 4.67351Z",
] as const;

/** The "o": one path with its hole, so the fill already reads as a ring. */
export const RING_PATH =
  "M58.4518 39.9974C49.9487 39.9974 43.0195 33.0845 43.0195 24.5651C43.0195 16.0457 49.9324 9.13281 58.4518 9.13281C66.955 9.13281 73.8841 16.0457 73.8841 24.5651C73.8841 33.0845 66.955 39.9974 58.4518 39.9974ZM58.4518 14.4879C52.8858 14.4879 48.3584 19.0153 48.3584 24.5813C48.3584 30.1474 52.8858 34.6748 58.4518 34.6748C64.0179 34.6748 68.5453 30.1474 68.5453 24.5813C68.5453 19.0153 64.0179 14.4879 58.4518 14.4879Z";

/**
 * The checkmark as a line, not the filled shape the logo ships: only a stroke
 * can be drawn. It is the same geometry (the filled shape is this line at
 * this width with round caps), so nothing is approximated.
 */
export const TICK_PATH = "M53.7466 24.0316L57.0732 27.3521L63.7102 20.7212";
export const TICK_WIDTH = 3.075;
/** Both segments: 4.6996 + 9.3822. The dash the drawing runs on. */
export const TICK_LENGTH = 14.0818;

/**
 * The middle of the "o" as a fraction of the logo's box. The logo is centred
 * by its box, and the mark sits right of and below that box's centre, so the
 * ring's beat and the opening both have to be told where the mark is.
 */
export const MARK_ORIGIN_X = 58.4518 / LOGO_WIDTH_UNITS;
export const MARK_ORIGIN_Y = 24.5732 / LOGO_HEIGHT_UNITS;

/**
 * The logo's width in points. It must equal `imageWidth` of the
 * expo-splash-screen plugin in `app.json`: the native splash and this
 * overlay's first frame are the same picture, and the swap is only invisible
 * while both draw it at one size.
 */
export const SPLASH_LOGO_WIDTH = 160;

/**
 * The splash's colours. The backgrounds are also in `app.json`
 * (`backgroundColor`, and `dark.backgroundColor`), which can't import this
 * file: keep them in step by hand.
 */
export const SPLASH_COLORS = {
  light: { background: WHITE, ink: NEUTRAL[700], ring: PRIMARY[700] },
  dark: { background: "#0D0D0D", ink: WHITE, ring: PRIMARY[500] },
} as const;

export type SplashColors = (typeof SPLASH_COLORS)[keyof typeof SPLASH_COLORS];
