import { useColorScheme } from "react-native";

import { PALETTE, SEMANTIC, type Mode } from "@/lib/tokens";

type Scales = typeof PALETTE.light;
type ScaleName = keyof Scales;

/** `--primary-700`, `--neutral-300`, and only the stops that scale really has:
 *  `base` stops at 200, and `--base-950` should not typecheck. */
type StopToken = {
  [Name in ScaleName]: `--${Name}-${keyof Scales[Name] & number}`;
}[ScaleName];

type SemanticToken = `--${keyof typeof SEMANTIC.light}`;

/** The handful of names that mean a stop without saying which.
 *
 *  They are aliases in `global.css` too — `--color-success` is declared as
 *  `hsl(var(--success-600))` — so this table is that file's, not a shorthand
 *  invented here. */
const ALIAS = {
  "--success": ["success", 600],
  "--neutral": ["neutral", 500],
  "--amber": ["amber", 500],
} as const satisfies Record<string, readonly [ScaleName, number]>;

type AliasToken = keyof typeof ALIAS;

export type ColorToken = SemanticToken | StopToken | AliasToken;

/**
 * One colour from the palette, in the mode the device is in.
 *
 * The token is spelled exactly as it is in `global.css`, so a screen that paints
 * through a style object and one that paints through a class name are asking for
 * the same thing by the same name. Anything committed to a single look reads
 * `lib/tokens.ts` directly instead — see the note there.
 */
export const useThemeColor = (token: ColorToken): string => {
  const scheme = useColorScheme();
  const mode: Mode = scheme === "dark" ? "dark" : "light";

  const semantic = SEMANTIC[mode] as Record<string, string>;
  const plain = token.slice(2);
  if (plain in semantic) return semantic[plain];

  if (token in ALIAS) {
    const [scale, stop] = ALIAS[token as AliasToken];
    return (PALETTE[mode][scale] as Record<number, string>)[stop];
  }

  const split = plain.lastIndexOf("-");
  const scale = plain.slice(0, split) as ScaleName;
  const stop = Number(plain.slice(split + 1));
  return (PALETTE[mode][scale] as Record<number, string>)[stop];
};
