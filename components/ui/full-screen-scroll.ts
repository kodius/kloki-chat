/**
 * For every screen that is one scrolling list or page: it scrolls from
 * anywhere on the screen and gives under the finger even when its content is
 * shorter than the screen, so a short list doesn't feel stuck. Spread onto
 * the list. Don't also grow its content to the screen's height: under a
 * header and a tab bar that the list scrolls beneath, content as tall as the
 * screen can be scrolled out from under them, and a short list hides its rows.
 */
export const FULL_SCREEN_SCROLL = {
  style: { flex: 1 },
  alwaysBounceVertical: true,
  overScrollMode: "always",
} as const;
