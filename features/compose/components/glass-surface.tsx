import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import type { ReactNode } from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";

import { cn } from "@/lib/cn";

export const HAS_GLASS = isLiquidGlassAvailable();

type Props = {
  children: ReactNode;
  style: ViewStyle & { borderRadius: number };
  className?: string;
};

/**
 * What floats over the messages: the system's glass where it has one
 * (iOS 26), a plain card elsewhere.
 *
 * The glass lies behind the children instead of holding them: as their
 * parent it kept the size it was first given when they grew.
 */
export const GlassSurface = (props: Props) =>
  HAS_GLASS ? (
    <View style={props.style}>
      <GlassView
        glassEffectStyle="regular"
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: props.style.borderRadius },
        ]}
      />
      {props.children}
    </View>
  ) : (
    <View
      className={cn("border border-border bg-card", props.className)}
      style={props.style}
    >
      {props.children}
    </View>
  );
