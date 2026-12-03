import { Stack } from "expo-router";

import { fadeScreenLayout } from "@/components/ui/screen-fade";
export default function AuthLayout() {
  return (
    <Stack
      screenLayout={fadeScreenLayout}
      screenOptions={{ headerShown: false }}
    />
  );
}
