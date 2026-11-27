import Storage from "expo-sqlite/kv-store";
import * as SecureStore from "expo-secure-store";

import type { Account } from "@/features/accounts/types/account";

/**
 * Where accounts are kept on the device.
 *
 * The list is ordinary data in the app's key-value store. Each API key, and
 * the Kloki session, is a secret and goes to the Keychain / Keystore instead.
 * Nothing the server sent is kept here: messages, users and the rest are
 * fetched fresh on every launch.
 */
const ACCOUNTS_KEY = "accounts";
const apiKeyKey = (accountId: number) => `klokichat.api-key.${accountId}`;
const KLOKI_SESSION_KEY = "klokichat.kloki-session";

export const readAccounts = async (): Promise<Account[]> => {
  const raw = await Storage.getItemAsync(ACCOUNTS_KEY);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Account[]) : [];
  } catch {
    return [];
  }
};

export const writeAccounts = (accounts: Account[]): Promise<void> =>
  Storage.setItemAsync(ACCOUNTS_KEY, JSON.stringify(accounts));

export const readApiKey = (accountId: number): Promise<string | null> =>
  SecureStore.getItemAsync(apiKeyKey(accountId));

export const writeApiKey = (accountId: number, apiKey: string): Promise<void> =>
  SecureStore.setItemAsync(apiKeyKey(accountId), apiKey);

export const deleteApiKey = (accountId: number): Promise<void> =>
  SecureStore.deleteItemAsync(apiKeyKey(accountId));

export const readKlokiSession = (): Promise<string | null> =>
  SecureStore.getItemAsync(KLOKI_SESSION_KEY);

export const writeKlokiSession = (session: string | null): Promise<void> =>
  session === null
    ? SecureStore.deleteItemAsync(KLOKI_SESSION_KEY)
    : SecureStore.setItemAsync(KLOKI_SESSION_KEY, session);
