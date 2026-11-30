import { NativeTabs } from "expo-router/unstable-native-tabs";

import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useMessages } from "@/lib/i18n/use-messages";

const { Trigger } = NativeTabs;
const { Label, Icon, Badge } = Trigger;

const badge = (count: number) =>
  count > 0 ? <Badge>{count > 99 ? "99+" : String(count)}</Badge> : null;

/** The platform's own tab bar; each tab is a stack of its own. */
export default function TabsLayout() {
  const m = useMessages();
  const store = usePerAccountStore();
  const tint = useThemeColor("--primary");

  return (
    <NativeTabs tintColor={tint}>
      <Trigger name="(inbox)">
        <Label>{m.tabs.inbox}</Label>
        <Icon sf={{ default: "tray", selected: "tray.fill" }} md="inbox" />
        {badge(store.unreads.countInCombinedFeed())}
      </Trigger>
      <Trigger name="feed">
        <Label>{m.tabs.feed}</Label>
        <Icon
          sf={{
            default: "bubble.left.and.bubble.right",
            selected: "bubble.left.and.bubble.right.fill",
          }}
          md="forum"
        />
      </Trigger>
      <Trigger name="channels">
        <Label>{m.tabs.channels}</Label>
        <Icon sf="number" md="tag" />
      </Trigger>
      <Trigger name="dms">
        <Label>{m.tabs.dms}</Label>
        <Icon
          sf={{ default: "person.2", selected: "person.2.fill" }}
          md="group"
        />
        {badge(store.unreads.countInDms())}
      </Trigger>
      <Trigger name="menu">
        <Label>{m.tabs.menu}</Label>
        <Icon sf="line.3.horizontal" md="menu" />
      </Trigger>
    </NativeTabs>
  );
}
