import { KLOKI_API_HOST } from "@/lib/env";
import { USER_AGENT } from "@/lib/user-agent";

/** A company the person belongs to in Kloki. */
export type KlokiProfile = { userId: string; companyName: string };

export class KlokiApiError extends Error {
  readonly httpStatus: number;

  constructor(routeName: string, httpStatus: number) {
    super(`${routeName}: ${httpStatus}`);
    this.name = "KlokiApiError";
    this.httpStatus = httpStatus;
  }

  /** The session is no longer good: signed out of Kloki, or expired. */
  get sessionRefused(): boolean {
    return this.httpStatus === 401;
  }
}

const request = async (
  routeName: string,
  args: {
    session: string;
    method: "GET" | "POST";
    path: string;
    body?: unknown;
  },
): Promise<unknown> => {
  const response = await fetch(`${KLOKI_API_HOST}${args.path}`, {
    method: args.method,
    headers: {
      Authorization: `Bearer ${args.session}`,
      Accept: "application/json",
      "User-Agent": USER_AGENT,
      ...(args.body === undefined
        ? {}
        : { "Content-Type": "application/json" }),
    },
    body: args.body === undefined ? undefined : JSON.stringify(args.body),
  });
  if (response.status !== 200)
    throw new KlokiApiError(routeName, response.status);
  return response.json();
};

/** The companies of whoever the session belongs to. */
export const getKlokiProfiles = async (
  session: string,
): Promise<KlokiProfile[]> => {
  const json = await request("getKlokiProfiles", {
    session,
    method: "GET",
    path: "/api/users/profiles",
  });
  if (!Array.isArray(json)) throw new KlokiApiError("getKlokiProfiles", 200);
  const profiles: KlokiProfile[] = [];
  for (const item of json as { id?: unknown; company_name?: unknown }[]) {
    if (
      (typeof item?.id === "string" || typeof item?.id === "number") &&
      typeof item.company_name === "string"
    ) {
      profiles.push({
        userId: String(item.id),
        companyName: item.company_name,
      });
    }
  }
  return profiles;
};

/** Makes another company the session's; resolves with the new session. */
export const switchKlokiProfile = async (
  session: string,
  userId: string,
): Promise<string> => {
  const json = await request("switchKlokiProfile", {
    session,
    method: "POST",
    path: "/api/users/switch-profile",
    body: { user_id: userId },
  });
  const token = (json as { auth_token?: unknown }).auth_token;
  if (typeof token !== "string")
    throw new KlokiApiError("switchKlokiProfile", 200);
  return token;
};

/**
 * A one-minute token that signs in to the chat of the session's company,
 * and that chat's address.
 */
export const postChatLoginToken = async (
  session: string,
): Promise<{ token: string; realmUrl: string }> => {
  const json = (await request("postChatLoginToken", {
    session,
    method: "POST",
    path: "/api/chat/login-token",
    body: {},
  })) as { token?: unknown; realm_url?: unknown };
  if (typeof json.token !== "string" || typeof json.realm_url !== "string") {
    throw new KlokiApiError("postChatLoginToken", 200);
  }
  return { token: json.token, realmUrl: json.realm_url };
};
