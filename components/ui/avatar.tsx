import { View } from "react-native";

import { _Text } from "@/components/ui/text";
import { getAvatarBg, initialsFromFullName } from "@/lib/avatar";

type Props = {
  /** Full name. Drives BOTH the initials and the colour, so one person reads as
   *  the same avatar on every screen. */
  name: string;
  /** Diameter in px. The initials scale off it. */
  size?: number;
};

const DEFAULT_SIZE = 38;

// The one initials avatar. Anything showing a person without a photo composes
// this rather than rebuilding the circle: four screens had already hand-rolled
// it before this existed, at four slightly different type sizes.
export const _Avatar = (props: Props) => {
  const size = props.size ?? DEFAULT_SIZE;

  return (
    <View
      className="shrink-0 items-center justify-center rounded-full"
      style={{
        width: size,
        height: size,
        backgroundColor: getAvatarBg(props.name),
      }}
    >
      <_Text
        className="font-bold text-primary-foreground"
        style={{ fontSize: Math.round(size * 0.34) }}
      >
        {initialsFromFullName(props.name)}
      </_Text>
    </View>
  );
};
