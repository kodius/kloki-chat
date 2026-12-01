import { Stack } from "expo-router";

import { MenuScreen } from "@/features/menu/components/menu-screen";
import { useMessages } from "@/lib/i18n/use-messages";

export default function Menu() {
  const m = useMessages();
  return (
    <>
      <Stack.Screen options={{ title: m.menu.title }} />
      <MenuScreen />
    </>
  );
}
