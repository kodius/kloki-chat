import { ActionSheetIOS, Alert, Platform } from "react-native";

/**
 * Asks the user to pick one of a few options, the platform's way: an action
 * sheet on iOS, a dialog on Android (which shows at most three choices).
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
  Alert.alert(
    args.title,
    args.message,
    args.options.map((option) => ({
      text: option.label,
      onPress: () => args.onChoose(option.value),
    })),
    { cancelable: true },
  );
};
