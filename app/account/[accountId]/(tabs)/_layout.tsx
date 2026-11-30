import { NativeTabs } from "expo-router/unstable-native-tabs";

import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useMessages } from "@/lib/i18n/use-messages";

const { Trigger } = NativeTabs;
const { Label, Icon, Badge } = Trigger;

/** The platform's own tab bar; each tab is a stack of its own. */
export default function TabsLayout() {
  const m = useMessages();
  const store = usePerAccountStore();
  const tint = useThemeColor("--primary");
  const unreadDms = store.unreads.countInDms();

  return (
    <NativeTabs tintColor={tint}>
      <Trigger name="(channels)">
        <Label>{m.channels.title}</Label>
        <Icon sf="number" md="tag" />
      </Trigger>
      <Trigger name="dms">
        <Label>{m.dms.title}</Label>
        <Icon
          sf={{ default: "bubble.left", selected: "bubble.left.fill" }}
          md="chat_bubble"
        />
        {unreadDms > 0 ? <Badge>{String(unreadDms)}</Badge> : null}
      </Trigger>
    </NativeTabs>
  );
}
