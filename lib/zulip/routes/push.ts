import type { ZulipApi } from "../api-client.ts";

/** The iOS app's id, which the server needs beside an APNs token. */
const IOS_APP_ID = "com.kodius.klokichat";

export type PushTokenKind = "fcm" | "apns";

/**
 * https://zulip.com/api/add-fcm-token and https://zulip.com/api/add-apns-token
 *
 * Tells the server where to send this account's notifications. On both
 * platforms the token is Firebase's: the Kloki server sends everything
 * through FCM, and takes an iOS device's FCM token where Zulip would take
 * an APNs one.
 */
export const registerPushToken = async (
  api: ZulipApi,
  args: { kind: PushTokenKind; token: string },
): Promise<void> => {
  await api.request("registerPushToken", (init) =>
    args.kind === "fcm"
      ? api.client.POST("/users/me/android_gcm_reg_id", {
          ...init,
          body: { token: args.token },
        })
      : api.client.POST("/users/me/apns_device_token", {
          ...init,
          body: { token: args.token, appid: IOS_APP_ID },
        }),
  );
};

/** https://zulip.com/api/remove-fcm-token and https://zulip.com/api/remove-apns-token */
export const unregisterPushToken = async (
  api: ZulipApi,
  args: { kind: PushTokenKind; token: string },
): Promise<void> => {
  await api.request("unregisterPushToken", (init) =>
    args.kind === "fcm"
      ? api.client.DELETE("/users/me/android_gcm_reg_id", {
          ...init,
          body: { token: args.token },
        })
      : api.client.DELETE("/users/me/apns_device_token", {
          ...init,
          body: { token: args.token },
        }),
  );
};
