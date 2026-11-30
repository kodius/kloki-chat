import { Platform } from "react-native";

import {
  displayMessagePush,
  removeReadMessages,
} from "@/features/push/helpers/display";
import { parsePushData } from "@/features/push/model/payload";

/**
 * What to do when a push arrives. On Android the app draws the
 * notification itself; on iOS the system has already shown the server's
 * own, and there is nothing to do.
 */
export const handlePush = async (
  data: Record<string, unknown> | undefined,
): Promise<void> => {
  if (Platform.OS !== "android") return;
  const push = parsePushData(data);
  if (!push) return;
  if (push.kind === "message") await displayMessagePush(push);
  else await removeReadMessages(push);
};
