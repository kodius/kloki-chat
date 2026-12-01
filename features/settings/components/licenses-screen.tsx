import { Stack } from "expo-router";
import { FlatList, View } from "react-native";

import { FULL_SCREEN_SCROLL } from "@/components/ui/full-screen-scroll";
import { _Text } from "@/components/ui/text";
import { useMessages } from "@/lib/i18n/use-messages";

type Entry = { name: string; version: string; license: string };

// Written by `pnpm generate:licenses`.
const LICENSES = require("@/assets/licenses.json") as Entry[];

/** The open-source software the app is built from, and each one's license. */
export const LicensesScreen = () => {
  const m = useMessages();
  return (
    <>
      <Stack.Screen options={{ title: m.settings.licenses }} />
      <FlatList
        data={LICENSES}
        keyExtractor={(entry) => entry.name}
        contentInsetAdjustmentBehavior="automatic"
        {...FULL_SCREEN_SCROLL}
        contentContainerStyle={{ paddingBottom: 32 }}
        renderItem={({ item }) => (
          <View className="flex-row items-center gap-3 px-screen py-2">
            <View className="flex-1">
              <_Text variant="body" numberOfLines={1}>
                {item.name}
              </_Text>
              {item.version ? (
                <_Text variant="caption">{item.version}</_Text>
              ) : null}
            </View>
            <_Text variant="caption">{item.license}</_Text>
          </View>
        )}
      />
    </>
  );
};
