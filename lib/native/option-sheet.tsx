import { Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { _Text } from "@/components/ui/text";
import { optionSheetStore } from "@/lib/native/option-sheet-store";
import { useWatch } from "@/lib/store/use-watch";

/**
 * Android's list of choices, from the bottom of the screen. Its alert dialog
 * holds three buttons at most, and iOS has an action sheet of its own.
 * Mounted once, at the root; shown by `chooseOption`.
 */
export const OptionSheet = () => {
  const store = useWatch(optionSheetStore);
  const insets = useSafeAreaInsets();
  const { request } = store;
  // Not kept mounted while hidden: an idle modal beside the navigator made
  // React report a state update before mount on some cold starts.
  if (!request) return null;

  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={() => store.close()}
    >
      <Pressable
        accessibilityRole="button"
        className="flex-1 justify-end bg-black/40"
        onPress={() => store.close()}
      >
        {/* A press on the sheet itself isn't a press beside it. */}
        <Pressable
          className="rounded-t-3xl bg-card pt-5"
          style={{
            paddingBottom: Math.max(insets.bottom, 12),
            maxHeight: "80%",
          }}
        >
          <View className="gap-1 px-6 pb-3">
            <_Text variant="body" className="font-semibold" numberOfLines={2}>
              {request.title}
            </_Text>
            {request.message ? (
              <_Text variant="caption" className="text-muted-foreground">
                {request.message}
              </_Text>
            ) : null}
          </View>
          <ScrollView>
            {request.options.map((option, index) => (
              <Pressable
                key={index}
                accessibilityRole="button"
                android_ripple={{ color: "rgba(127,127,127,0.2)" }}
                className="min-h-14 justify-center px-6"
                onPress={() => {
                  store.close();
                  option.onPress();
                }}
              >
                <_Text variant="body">{option.label}</_Text>
              </Pressable>
            ))}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
};
