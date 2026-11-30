import { Check, ChevronRight } from "lucide-react-native";
import { Pressable } from "react-native";

import { _Text } from "@/components/ui/text";
import { cn } from "@/lib/cn";
import { useThemeColor } from "@/hooks/use-theme-color";

type Props = {
  /** As shown: see `topicDisplayName`. */
  name: string;
  /** The topic has no name of its own. */
  unnamed: boolean;
  resolved: boolean;
  onPress: () => void;
};

/** In a channel's list: the topic of the messages below, leading to it. */
export const TopicRow = (props: Props) => {
  const color = useThemeColor("--muted-foreground");
  return (
    <Pressable
      accessibilityRole="button"
      onPress={props.onPress}
      className="mx-screen mt-4 flex-row items-center gap-1 rounded-lg bg-card px-3 py-1.5 active:opacity-60"
    >
      {props.resolved ? <Check size={16} color={color} /> : null}
      <_Text
        variant="strong"
        numberOfLines={1}
        className={cn("flex-1", props.unnamed && "italic")}
      >
        {props.name}
      </_Text>
      <ChevronRight size={16} color={color} />
    </Pressable>
  );
};
