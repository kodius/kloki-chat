import { useState } from "react";
import { Image } from "react-native";

import { _Avatar } from "@/components/ui/avatar";
import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { resolveAvatarUrl } from "@/features/users/helpers/avatar-url";

type Props = { userId: number; size?: number; fallbackName?: string };

/** A user's photo, or their initials when they have none or it won't load. */
export const UserAvatar = (props: Props) => {
  const store = usePerAccountStore();
  const user = store.users.get(props.userId);
  const size = props.size ?? 38;
  const name = user?.fullName ?? props.fallbackName ?? "?";
  const url = resolveAvatarUrl(store.realmUrl, user?.avatarUrl ?? null);
  const [failed, setFailed] = useState(false);

  if (!url || failed) return <_Avatar name={name} size={size} />;
  return (
    <Image
      source={{ uri: url }}
      onError={() => setFailed(true)}
      style={{ width: size, height: size, borderRadius: size / 2 }}
    />
  );
};
