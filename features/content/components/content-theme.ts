import { createContext, useContext, useMemo } from "react";
import { useColorScheme, type TextStyle, type ViewStyle } from "react-native";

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
  /** A mention of someone else. */
  mention: TextStyle;
  /** A mention that reaches the reader: of them, or of everyone. */
  mentionSelf: TextStyle;
  time: TextStyle;
  spoilerHeader: ViewStyle;
  spoilerBorder: string;
  icon: string;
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
  caption: TextStyle;
};

export const useBuildContentTheme = (
  platformIsAndroid: boolean,
): ContentTheme => {
  const isDark = useColorScheme() === "dark";
  const foreground = useThemeColor("--foreground");
  const muted = useThemeColor("--muted-foreground");
  const primary = useThemeColor("--primary");
  const card = useThemeColor("--card");
  const border = useThemeColor("--border");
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
      mention: { color: primary, fontWeight: "600" },
      // The primary color washed out, so the text on it reads in both themes.
      mentionSelf: {
        color: foreground,
        backgroundColor: `${primary}${isDark ? "66" : "2e"}`,
        fontWeight: "700",
      },
      time: { backgroundColor: card, fontWeight: "600" },
      spoilerHeader: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingVertical: 6,
      },
      spoilerBorder: border,
      icon: muted,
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
      caption: { ...text, fontSize: 14, lineHeight: 19, color: muted },
    };
  }, [
    foreground,
    muted,
    primary,
    card,
    border,
    isDark,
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
