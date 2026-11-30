import { useState } from "react";

import {
  INITIAL_REMOTE_SETTING,
  requestValue,
  settle,
  shownValue,
  type RemoteSettingState,
} from "@/features/settings/helpers/remote-setting";

/**
 * A setting kept by the server, changed with a tap that shows at once.
 * `serverValue` is the store's; `send` asks the server for a new one.
 * If the server refuses, the shown value goes back and `onError` is told.
 */
export const useRemoteSetting = <T>(args: {
  serverValue: T;
  send: (value: T) => Promise<void>;
  onError: (requested: T) => void;
}): [T, (value: T) => void] => {
  const [state, setState] = useState<RemoteSettingState<T>>(
    INITIAL_REMOTE_SETTING,
  );
  // The server caught up: nothing is pending any more.
  const settled = settle(state, { kind: "server", value: args.serverValue });
  if (settled !== state) setState(settled);

  const change = (value: T) => {
    setState(requestValue(value));
    args.send(value).catch(() => {
      setState((current) => settle(current, { kind: "failed", value }));
      args.onError(value);
    });
  };
  return [shownValue(settled, args.serverValue), change];
};
