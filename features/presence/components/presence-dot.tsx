import { View } from "react-native";

import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { useWatch } from "@/lib/store/use-watch";

/**
 * A dot on a user's photo: green while they are active, a ring while they
 * are around but idle, nothing when they are away.
 */
export const PresenceDot = (props: { userId: number; size?: number }) => {
  const store = usePerAccountStore();
  const presence = useWatch(store.presence);
  const status = presence.statusOf(props.userId);
  if (status === "offline") return null;
  const size = props.size ?? 12;
  return (
    <View
      className={
        status === "active"
          ? "absolute bottom-0 right-0 rounded-full border-2 border-background bg-success"
          : "absolute bottom-0 right-0 rounded-full border-2 border-success bg-background"
      }
      style={{ width: size, height: size }}
    />
  );
};
