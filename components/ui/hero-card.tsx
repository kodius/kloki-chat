import { useState, type ReactNode } from "react";
import { StyleSheet, View, type LayoutChangeEvent } from "react-native";
import Svg, {
  Defs,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";

import { HERO } from "@/components/ui/hero-palette";

const RADIUS = 28;

/**
 * Kloki GO's indigo card: the app icon's field, with its warm glow in the
 * bottom-left corner and its ring's light in the top right. The gradients are
 * drawn at the card's measured size, so the glows stay round on a wide card.
 */
export const HeroCard = (props: { children: ReactNode }) => {
  const [size, setSize] = useState({ width: 0, height: 0 });

  const handleLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize((previous) =>
      previous.width === width && previous.height === height
        ? previous
        : { width, height },
    );
  };
  const glow = size.width * 0.6;

  return (
    <View
      onLayout={handleLayout}
      style={{
        borderRadius: RADIUS,
        borderCurve: "continuous",
        backgroundColor: HERO.bottom,
        boxShadow: `0 18px 32px -16px ${HERO.shadow}`,
      }}
    >
      {size.width > 0 ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.clip]}
        >
          <Svg width={size.width} height={size.height}>
            <Defs>
              <LinearGradient id="hero-field" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={HERO.top} />
                <Stop offset="0.75" stopColor={HERO.bottom} />
              </LinearGradient>
              <RadialGradient
                id="hero-warm"
                gradientUnits="userSpaceOnUse"
                cx={0}
                cy={size.height}
                r={glow}
              >
                <Stop offset="0" stopColor={HERO.glow} stopOpacity={0.8} />
                <Stop offset="1" stopColor={HERO.glow} stopOpacity={0} />
              </RadialGradient>
              <RadialGradient
                id="hero-ring"
                gradientUnits="userSpaceOnUse"
                cx={size.width * 0.9}
                cy={size.height * 0.1}
                r={glow * 0.85}
              >
                <Stop offset="0" stopColor={HERO.ring} stopOpacity={0.55} />
                <Stop offset="1" stopColor={HERO.ring} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#hero-field)" />
            <Rect width="100%" height="100%" fill="url(#hero-warm)" />
            <Rect width="100%" height="100%" fill="url(#hero-ring)" />
          </Svg>
        </View>
      ) : null}
      <View style={styles.body}>{props.children}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  clip: { borderRadius: RADIUS, borderCurve: "continuous", overflow: "hidden" },
  body: { padding: 20 },
});
