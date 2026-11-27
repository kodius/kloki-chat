import { createContext, useContext, useMemo } from "react";
import type { TextStyle, ViewStyle } from "react-native";

import { useThemeColor } from "@/hooks/use-theme-color";
import { FONT_FAMILY } from "@/lib/fonts";

const MONO = "Menlo";
const MONO_ANDROID = "monospace";

/**
 * The styles message content is drawn with, resolved once per screen.
 *
 * Content is drawn with plain style objects, not class names: a screen of
 * messages is hundreds of small text nodes, and resolving a class list for
 * each one is the cost that shows up in scrolling.
 */
export type ContentTheme = {
  text: TextStyle;
  strong: TextStyle;
  emphasis: TextStyle;
  deleted: TextStyle;
  link: TextStyle;
  mention: TextStyle;
  inlineCode: TextStyle;
  heading: TextStyle[];
  paragraphGap: number;
  quote: ViewStyle;
  codeBlock: ViewStyle;
  codeText: TextStyle;
  codeToken: Record<string, TextStyle>;
  rule: ViewStyle;
  bullet: TextStyle;
  tableCell: ViewStyle;
  tableBorder: string;
  imagePlaceholder: string;
  muted: TextStyle;
};

export const useBuildContentTheme = (
  platformIsAndroid: boolean,
): ContentTheme => {
  const foreground = useThemeColor("--foreground");
  const muted = useThemeColor("--muted-foreground");
  const primary = useThemeColor("--primary");
  const card = useThemeColor("--card");
  const border = useThemeColor("--border");
  const mentionBg = useThemeColor("--primary-100");
  const danger = useThemeColor("--danger-600");
  const success = useThemeColor("--success-700");
  const blue = useThemeColor("--blue-600");

  return useMemo(() => {
    const mono = platformIsAndroid ? MONO_ANDROID : MONO;
    const text: TextStyle = {
      fontFamily: FONT_FAMILY,
      fontVariant: ["lining-nums"],
      fontSize: 16,
      lineHeight: 22,
      color: foreground,
    };
    return {
      text,
      strong: { fontWeight: "700" },
      emphasis: { fontStyle: "italic" },
      deleted: { textDecorationLine: "line-through" },
      link: { color: primary },
      mention: {
        color: primary,
        backgroundColor: mentionBg,
        fontWeight: "600",
      },
      inlineCode: { fontFamily: mono, fontSize: 14, backgroundColor: card },
      heading: [26, 22, 19, 17, 16, 16].map((fontSize) => ({
        ...text,
        fontSize,
        lineHeight: Math.round(fontSize * 1.3),
        fontWeight: "700",
      })),
      paragraphGap: 6,
      quote: { borderLeftWidth: 3, borderLeftColor: border, paddingLeft: 10 },
      codeBlock: { backgroundColor: card, borderRadius: 8, padding: 10 },
      codeText: {
        fontFamily: mono,
        fontSize: 13,
        lineHeight: 18,
        color: foreground,
      },
      codeToken: {
        k: { color: primary },
        kd: { color: primary },
        kn: { color: primary },
        kr: { color: primary },
        kt: { color: primary },
        s: { color: success },
        s1: { color: success },
        s2: { color: success },
        c: { color: muted, fontStyle: "italic" },
        c1: { color: muted, fontStyle: "italic" },
        cm: { color: muted, fontStyle: "italic" },
        m: { color: blue },
        mi: { color: blue },
        mf: { color: blue },
        nf: { color: blue },
        nb: { color: blue },
        err: { color: danger },
      },
      rule: { height: 1, backgroundColor: border, marginVertical: 6 },
      bullet: { ...text, color: muted, width: 22 },
      tableCell: { paddingHorizontal: 8, paddingVertical: 4, minWidth: 60 },
      tableBorder: border,
      imagePlaceholder: card,
      muted: { ...text, color: muted, fontStyle: "italic" },
    };
  }, [
    foreground,
    muted,
    primary,
    card,
    border,
    mentionBg,
    danger,
    success,
    blue,
    platformIsAndroid,
  ]);
};

export const ContentThemeContext = createContext<ContentTheme | null>(null);

export const useContentTheme = (): ContentTheme => {
  const theme = useContext(ContentThemeContext);
  if (!theme)
    throw new Error("Message content drawn outside a ContentThemeContext");
  return theme;
};
