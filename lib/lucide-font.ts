import { renderToImageAsync } from "expo-font";
import type { ColorValue, ImageSourcePropType } from "react-native";

/**
 * Lucide as an icon family for the native tab bar, as Kloki GO has it, so the
 * two apps' bars are drawn in one hand (and in the one the rest of this app
 * uses, `lucide-react-native`).
 *
 * The bar takes a bitmap, not a component, so the icon is drawn from Lucide's
 * icon font. `lucide.ttf` is in the binary (the `expo-font` plugin in
 * `app.json`): a build made before it was added shows empty boxes, and needs
 * rebuilding rather than a change here.
 */
const FONT_FAMILY = "lucide";

/**
 * Decimal codepoints from `lucide-static@1.45.0`'s `font/codepoints.json`,
 * for the icons in use. Add one by copying its number from there.
 */
const GLYPHS = {
  "circle-check": 57894,
  hash: 57583,
  inbox: 57591,
  "messages-square": 58381,
  users: 57764,
} as const;

export type LucideIconName = keyof typeof GLYPHS;

export const lucideFont: {
  getImageSource: (
    name: LucideIconName,
    size: number,
    color: ColorValue,
  ) => Promise<ImageSourcePropType | null>;
} = {
  getImageSource: async (name, size, color) => {
    const image = await renderToImageAsync(String.fromCodePoint(GLYPHS[name]), {
      fontFamily: FONT_FAMILY,
      size,
      color: typeof color === "string" ? color : undefined,
    });
    return {
      uri: image.uri,
      width: image.width,
      height: image.height,
      scale: image.scale,
    };
  },
};
