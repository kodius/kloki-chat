import { cloneElement, isValidElement, type ReactElement } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  type GestureResponderEvent,
  type PressableProps,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import {
  ICON_SIZE_BY_SIZE,
  ICON_STROKE_WIDTH,
  INLINE_HIT_SLOP,
  PRESS_IN_DURATION,
  PRESS_OUT_DURATION,
  PRESS_SCALE,
  sizeContainerClass,
  sizeTextClass,
  variantContainerClass,
  variantIconColorLiteral,
  variantIconColorToken,
  variantTextClass,
  type ButtonSize,
  type ButtonVariant,
} from "@/components/ui/button-variants";
import { useThemeColor } from "@/hooks/use-theme-color";
import { cn } from "@/lib/cn";

type Props = Omit<PressableProps, "children"> & {
  children: React.ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  // Text to keep beside the spinner while `loading`. Without it a loading button
  // collapses to a bare spinner, which is fine for a fast submit but says nothing
  // during a slow one — the attendance clock-in waits on a GPS fix that can run
  // 12 s. Only meaningful on the flex-row sizes (`default`, `lg`).
  loadingLabel?: string;
  // Optional leading icon for labeled buttons. Its color and size are owned by
  // the variant/size — callers pass the icon element, never its color.
  icon?: React.ReactNode;
  // Optional trailing icon, same rules as `icon`. Exists for the "see all >"
  // affordance every card header carries.
  trailingIcon?: React.ReactNode;
};

type IconProps = {
  size?: number;
  strokeWidth?: number;
  color?: string;
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export const _Button = (props: Props) => {
  const variant = props.variant ?? "primary";
  const size = props.size ?? "default";
  const isDisabled = props.disabled || props.loading;
  const themeIconColor = useThemeColor(variantIconColorToken[variant]);
  const iconColor = variantIconColorLiteral[variant] ?? themeIconColor;

  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = (event: GestureResponderEvent) => {
    scale.value = withTiming(PRESS_SCALE, { duration: PRESS_IN_DURATION });
    props.onPressIn?.(event);
  };

  const handlePressOut = (event: GestureResponderEvent) => {
    scale.value = withTiming(1, { duration: PRESS_OUT_DURATION });
    props.onPressOut?.(event);
  };

  const styleIcon = (node: React.ReactNode) => {
    if (!isValidElement(node)) return node;
    const child = node as ReactElement<IconProps>;
    return cloneElement(child, {
      size: child.props.size ?? ICON_SIZE_BY_SIZE[size],
      strokeWidth: child.props.strokeWidth ?? ICON_STROKE_WIDTH,
      color: child.props.color ?? iconColor,
    });
  };

  const renderChildren = () => {
    if (props.loading) {
      const spinner = <ActivityIndicator color={iconColor} />;
      if (!props.loadingLabel) return spinner;
      return (
        <>
          {spinner}
          <Text className={cn(variantTextClass[variant], sizeTextClass[size])}>
            {props.loadingLabel}
          </Text>
        </>
      );
    }

    // Icon-only buttons pass the icon as their single child.
    const isIconSize = size === "icon" || size === "icon_circle";
    if (isIconSize) {
      return styleIcon(props.children);
    }

    // Labeled buttons: the variant owns the label color, so a string child is
    // always wrapped in the variant's text style — callers never set it.
    const label =
      typeof props.children === "string" ? (
        <Text className={cn(variantTextClass[variant], sizeTextClass[size])}>
          {props.children}
        </Text>
      ) : (
        props.children
      );

    if (props.icon || props.trailingIcon) {
      return (
        <>
          {props.icon ? styleIcon(props.icon) : null}
          {label}
          {props.trailingIcon ? styleIcon(props.trailingIcon) : null}
        </>
      );
    }

    return label;
  };

  return (
    <AnimatedPressable
      {...props}
      hitSlop={size === "inline" ? INLINE_HIT_SLOP : props.hitSlop}
      disabled={isDisabled}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={animatedStyle}
      className={cn(
        sizeContainerClass[size],
        variantContainerClass[variant],
        // A loading button is disabled too, but it must not recede: it is the
        // one the user just pressed. Only a button that is out of reach because
        // something ELSE is in flight dims.
        props.disabled && !props.loading ? "opacity-60" : null,
        props.className,
      )}
    >
      {renderChildren()}
    </AnimatedPressable>
  );
};
