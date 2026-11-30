import type { Settings } from "@/features/settings/helpers/narrow-settings";
import { settingsStore } from "@/features/settings/store/settings-store";
import { useWatch } from "@/lib/store/use-watch";

/** The device's settings, re-rendering when one changes. */
export const useSettings = (): Settings => useWatch(settingsStore).values;
