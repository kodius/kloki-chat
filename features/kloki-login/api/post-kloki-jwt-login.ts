import { fetch as expoFetch } from "expo/fetch";

import { USER_AGENT } from "@/lib/user-agent";
import { apiErrorFromResponse, apiErrorFromThrow } from "@/lib/zulip/api-error";

const ROUTE = "postKlokiJwtLogin";

/**
 * Signs in with a Kloki chat token, the way a mobile app does.
 *
 * The server answers with a redirect to `zulip://login?…`, carrying the API
 * key encrypted with `mobileFlowOtp`. That URL is returned, not followed.
 *
 * This is the Kloki fork's `/accounts/login/jwt/`, outside the API. It needs
 * `expo/fetch`: React Native's own `fetch` always follows redirects, and
 * following one to a `zulip://` URL just fails.
 */
export const postKlokiJwtLogin = async (args: {
  realmUrl: string;
  token: string;
  mobileFlowOtp: string;
}): Promise<string> => {
  let response: Response;
  try {
    response = await expoFetch(`${args.realmUrl}/accounts/login/jwt/`, {
      method: "POST",
      redirect: "manual",
      credentials: "omit",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": USER_AGENT,
      },
      body: new URLSearchParams({
        token: args.token,
        mobile_flow_otp: args.mobileFlowOtp,
      }).toString(),
    });
  } catch (cause) {
    throw apiErrorFromThrow(ROUTE, cause);
  }

  const location = response.headers.get("location");
  if (response.status >= 300 && response.status <= 399 && location) {
    return location;
  }
  let json: unknown = null;
  try {
    json = JSON.parse(await response.text());
  } catch {
    // Not JSON: an error page, most likely.
  }
  throw apiErrorFromResponse(ROUTE, response.status, json);
};
