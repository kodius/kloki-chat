import { useLocalSearchParams } from "expo-router";

import { ProfileScreen } from "@/features/profile/components/profile-screen";

export default function UserProfile() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  return <ProfileScreen userId={Number(userId)} />;
}
