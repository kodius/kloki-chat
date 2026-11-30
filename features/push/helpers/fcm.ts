import {
  AuthorizationStatus,
  getMessaging,
  getToken,
  hasPermission,
  onTokenRefresh,
  requestPermission,
} from "@react-native-firebase/messaging";
import { PermissionsAndroid, Platform } from "react-native";

/** This device's Firebase token: where the server sends its notifications. */
export const getFcmToken = (): Promise<string> => getToken(getMessaging());

export const onFcmTokenRefresh = (
  callback: (token: string) => void,
): (() => void) => onTokenRefresh(getMessaging(), callback);

const allowed = (status: number): boolean =>
  status === AuthorizationStatus.AUTHORIZED ||
  status === AuthorizationStatus.PROVISIONAL;

/** Whether notifications may be shown, without asking. */
export const hasNotificationPermission = async (): Promise<boolean> => {
  if (Platform.OS === "android") {
    // Before Android 13 there was nothing to ask.
    if (Number(Platform.Version) < 33) return true;
    return PermissionsAndroid.check(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    );
  }
  return allowed(await hasPermission(getMessaging()));
};

/** Asks the user, the first time; later calls only report what they said. */
export const requestNotificationPermission = async (): Promise<boolean> => {
  if (Platform.OS === "android") {
    if (Number(Platform.Version) < 33) return true;
    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    );
    return result === PermissionsAndroid.RESULTS.GRANTED;
  }
  return allowed(await requestPermission(getMessaging()));
};
