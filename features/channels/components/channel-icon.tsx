import { Globe, Hash, Lock } from "lucide-react-native";
import { View } from "react-native";

import type { ZulipStream } from "@/lib/zulip/types";

type Props = {
  channel: Pick<ZulipStream, "invite_only" | "is_web_public"> | null;
  /** The subscription's `#rrggbb`. */
  color: string;
  size?: number;
};

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** The channel's kind (public, private, web-public) on a tile of its color. */
export const ChannelIcon = ({ channel, color, size = 32 }: Props) => {
  const Icon = channel?.invite_only
    ? Lock
    : channel?.is_web_public
      ? Globe
      : Hash;
  // The color is the user's own choice, stored on the server: data, not a token.
  const tint = HEX_COLOR.test(color) ? color : "#76ce90";
  return (
    <View
      className="items-center justify-center rounded-lg"
      style={{ width: size, height: size, backgroundColor: `${tint}24` }}
    >
      <Icon size={size * 0.53} color={tint} />
    </View>
  );
};
