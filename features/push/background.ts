import notifee from "@notifee/react-native";
import {
  getMessaging,
  setBackgroundMessageHandler,
} from "@react-native-firebase/messaging";

import { handlePush } from "@/features/push/helpers/handle-push";

/**
 * What runs when a push arrives and the app isn't on screen. It has to be
 * registered before anything else, at the app's entry (`index.js`): the
 * system starts the JavaScript without any screen for it.
 */
setBackgroundMessageHandler(getMessaging(), async (message) => {
  await handlePush(message.data);
});

// A tap on a notification while the app is closed is picked up when it
// opens (`usePushNavigation`); the library only wants a handler to exist.
notifee.onBackgroundEvent(async () => {});
