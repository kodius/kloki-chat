import Storage from "expo-sqlite/kv-store";
import { Appearance } from "react-native";

import {
  DEFAULT_SETTINGS,
  parseSettings,
  type Settings,
} from "@/features/settings/helpers/narrow-settings";
import { Notifier } from "@/lib/store/notifier";

const SETTINGS_KEY = "settings";

/**
 * The user's choices that hold on this device, across accounts. Loaded once
 * at launch, before the first screen; a change is saved as it is made.
 */
class SettingsStore extends Notifier {
  values: Settings = DEFAULT_SETTINGS;

  async load(): Promise<void> {
    this.values = parseSettings(await Storage.getItemAsync(SETTINGS_KEY));
    this.applyTheme();
    this.notify();
  }

  /** Makes the whole app, native parts too, take the chosen theme. */
  private applyTheme(): void {
    const { theme } = this.values;
    Appearance.setColorScheme(theme === "system" ? "unspecified" : theme);
  }

  set<K extends keyof Settings>(key: K, value: Settings[K]): void {
    this.values = { ...this.values, [key]: value };
    if (key === "theme") this.applyTheme();
    this.notify();
    void Storage.setItemAsync(SETTINGS_KEY, JSON.stringify(this.values));
  }
}

export const settingsStore = new SettingsStore();
