import { NativeTabs } from "expo-router/unstable-native-tabs";

import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useMessages } from "@/lib/i18n/use-messages";
import { lucideFont, type LucideIconName } from "@/lib/lucide-font";
import { openKlokiGo } from "@/lib/native/open-kloki-go";

const { Trigger } = NativeTabs;
const { Label, Icon, Badge, VectorIcon } = Trigger;

const badge = (count: number) =>
  count > 0 ? <Badge>{count > 99 ? "99+" : String(count)}</Badge> : null;

// A function that returns the `Icon`, not a component around it: the bar
// finds a tab's parts by their type, and drops what it doesn't know.
// `template` lets the bar colour the picture; left out, it stays white.
const lucideIcon = (name: LucideIconName) => (
  <Icon
    src={<VectorIcon family={lucideFont} name={name} />}
    renderingMode="template"
  />
);

/**
 * The platform's own tab bar; each tab is a stack of its own. The last one is
 * the way to Kloki GO, as GO's last one is the way here: it opens the other
 * app instead of a screen.
 */
export default function TabsLayout() {
  const m = useMessages();
  const store = usePerAccountStore();
  const tint = useThemeColor("--primary");

  return (
    <NativeTabs tintColor={tint}>
      <Trigger name="(inbox)">
        <Label>{m.tabs.inbox}</Label>
        {lucideIcon("inbox")}
        {badge(store.unreads.countInCombinedFeed())}
      </Trigger>
      <Trigger name="feed">
        <Label>{m.tabs.feed}</Label>
        {lucideIcon("messages-square")}
      </Trigger>
      <Trigger name="channels">
        <Label>{m.tabs.channels}</Label>
        {lucideIcon("hash")}
      </Trigger>
      <Trigger name="dms">
        <Label>{m.tabs.dms}</Label>
        {lucideIcon("users")}
        {badge(store.unreads.countInDms())}
      </Trigger>
      <Trigger
        name="kloki"
        disabled
        listeners={{ tabPress: () => void openKlokiGo() }}
      >
        <Label>{m.tabs.kloki}</Label>
        {lucideIcon("circle-check")}
      </Trigger>
    </NativeTabs>
  );
}
