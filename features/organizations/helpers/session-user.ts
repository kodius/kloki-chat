/**
 * The Kloki profile a session stands for: the `user_id` in its JWT. Read
 * without checking the signature: it only marks which company is current.
 */
export const sessionUserId = (session: string): string | null => {
  const parts = session.split(".");
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const bytes = Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
    const claims: unknown = JSON.parse(new TextDecoder().decode(bytes));
    const userId = (claims as { user_id?: unknown }).user_id;
    return typeof userId === "number" || typeof userId === "string"
      ? String(userId)
      : null;
  } catch {
    return null;
  }
};
