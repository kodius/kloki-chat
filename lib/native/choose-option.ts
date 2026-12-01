import { ActionSheetIOS, Platform } from "react-native";

import { optionSheetStore } from "./option-sheet-store.ts";

/**
 * Asks the user to pick one of a few options, the platform's way: an action
 * sheet on iOS, a list from the bottom of the screen on Android (`OptionSheet`).
 */
export const chooseOption = <T>(args: {
  title: string;
  message?: string;
  options: { label: string; value: T }[];
  cancelLabel: string;
  onChoose: (value: T) => void;
}): void => {
  if (Platform.OS === "ios") {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: args.title,
        message: args.message,
        options: [
          ...args.options.map((option) => option.label),
          args.cancelLabel,
        ],
        cancelButtonIndex: args.options.length,
      },
      (index) => {
        const chosen = args.options[index];
        if (chosen) args.onChoose(chosen.value);
      },
    );
    return;
  }
  optionSheetStore.show({
    title: args.title,
    message: args.message,
    options: args.options.map((option) => ({
      label: option.label,
      onPress: () => args.onChoose(option.value),
    })),
  });
};
