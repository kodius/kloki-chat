import { useState } from "react";
import { Image, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { _Button } from "@/components/ui/button";
import { _Text } from "@/components/ui/text";
import { beginWebSignIn } from "@/features/kloki-login/helpers/web-sign-in";
import { useMessages } from "@/lib/i18n/use-messages";

const ICON = require("@/assets/images/icon.png");

export const SignInScreen = () => {
  const m = useMessages();
  const insets = useSafeAreaInsets();
  const [opening, setOpening] = useState(false);
  const [browserFailed, setBrowserFailed] = useState(false);

  const handleSignIn = async () => {
    setOpening(true);
    setBrowserFailed(false);
    try {
      await beginWebSignIn();
    } catch {
      setBrowserFailed(true);
    } finally {
      setOpening(false);
    }
  };

  return (
    <View
      className="flex-1 bg-background px-screen"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom + 24 }}
    >
      <View className="flex-1 items-center justify-center gap-4">
        <Image
          source={ICON}
          style={{ width: 96, height: 96, borderRadius: 24 }}
        />
        <_Text variant="display" className="text-center">
          {m.signIn.title}
        </_Text>
        <_Text variant="muted" className="text-center">
          {m.signIn.subtitle}
        </_Text>
      </View>
      {browserFailed ? (
        <_Text variant="destructive" className="mb-3 text-center">
          {m.signIn.browserFailed}
        </_Text>
      ) : null}
      <_Button loading={opening} onPress={handleSignIn}>
        {m.signIn.withKloki}
      </_Button>
    </View>
  );
};
