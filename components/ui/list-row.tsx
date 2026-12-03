import { ChevronRight, type LucideIcon } from "lucide-react-native";
import { Pressable, View } from "react-native";

import { _Text } from "@/components/ui/text";
import { useThemeColor } from "@/hooks/use-theme-color";
import { cn } from "@/lib/cn";

type Tone = "neutral" | "primary" | "destructive";

type Props = {
  /** On a tile tinted by the tone. */
  icon?: LucideIcon;
  tone?: Tone;
  label: string;
  /** A second line under the label. */
  sub?: string;
  /** The current choice, at the right. */
  value?: string;
  trailing?: React.ReactNode;
  /** Shown by default on a row that leads somewhere. */
  chevron?: boolean;
  destructive?: boolean;
  onPress?: () => void;
};

const TILE: Record<Tone, string> = {
  neutral: "bg-muted",
  primary: "bg-primary-50",
  destructive: "bg-danger-100",
};

const ICON_TOKEN = {
  neutral: "--foreground",
  primary: "--primary-700",
  destructive: "--destructive",
} as const;

/** A row of a `ListGroup`, Kloki GO's: icon tile, bold label, value, chevron. */
export const ListRow = (props: Props) => {
  const tone: Tone = props.destructive
    ? "destructive"
    : (props.tone ?? "neutral");
  const iconColor = useThemeColor(ICON_TOKEN[tone]);
  const chevronColor = useThemeColor("--neutral-300");
  const showChevron =
    (props.chevron ?? Boolean(props.onPress)) && !props.destructive;
  const Icon = props.icon;

  return (
    <Pressable
      accessibilityRole={props.onPress ? "button" : undefined}
      disabled={!props.onPress}
      onPress={props.onPress}
      className="flex-row items-center gap-3 px-3.5 py-3 active:opacity-70"
    >
      {Icon ? (
        <View
          className={cn(
            "h-[38px] w-[38px] items-center justify-center rounded-xl",
            TILE[tone],
          )}
        >
          <Icon size={19} strokeWidth={1.9} color={iconColor} />
        </View>
      ) : null}
      <View className="flex-1 gap-0.5">
        <_Text
          className={cn(
            "text-[15px] font-bold",
            props.destructive ? "text-destructive" : "text-foreground",
          )}
          numberOfLines={2}
        >
          {props.label}
        </_Text>
        {props.sub ? (
          <_Text
            className="text-[13px] font-medium text-muted-foreground"
            numberOfLines={2}
          >
            {props.sub}
          </_Text>
        ) : null}
      </View>
      {props.value ? (
        <_Text
          className="max-w-[150px] text-[15px] font-semibold text-muted-foreground"
          numberOfLines={1}
        >
          {props.value}
        </_Text>
      ) : null}
      {props.trailing}
      {showChevron ? (
        <ChevronRight size={16} color={chevronColor} strokeWidth={2} />
      ) : null}
    </Pressable>
  );
};
