import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";

import { _Text } from "@/components/ui/text";
import { PerAccountStoreContext } from "@/features/account-store/hooks/use-per-account-store";
import { RecoveringContext } from "@/features/account-store/hooks/use-recovering";
import type { UpdateMachine } from "@/features/account-store/store/update-machine";
import { useGlobalStore } from "@/features/accounts/hooks/use-global-store";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useMessages } from "@/lib/i18n/use-messages";
import { useWatch } from "@/lib/store/use-watch";

type Props = React.PropsWithChildren<{ accountId: number }>;

/**
 * Gives an account's screens its store: starts the account's machine if it
 * isn't running, shows a loader until the first snapshot is in, and leaves
 * for the sign-in screen once the account is gone.
 */
export const PerAccountStoreProvider = (props: Props) => {
  const global = useGlobalStore();
  const machine = global.machine(props.accountId);

  if (!machine) return <Redirect href="/" />;
  return <WithMachine machine={machine}>{props.children}</WithMachine>;
};

const WithMachine = (
  props: React.PropsWithChildren<{ machine: UpdateMachine }>,
) => {
  const m = useMessages();
  const spinner = useThemeColor("--primary");
  const { state } = useWatch(props.machine);

  if (state.status === "unauthorized") return <Redirect href="/" />;

  if (state.status === "loading") {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-background">
        <ActivityIndicator color={spinner} />
        <_Text variant="muted">{m.account.loading}</_Text>
      </View>
    );
  }

  return (
    <PerAccountStoreContext.Provider value={state.store}>
      <RecoveringContext.Provider value={state.recovering}>
        {props.children}
      </RecoveringContext.Provider>
    </PerAccountStoreContext.Provider>
  );
};
