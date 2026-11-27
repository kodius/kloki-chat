/**
 * An avatar URL from the server, made absolute. Uploaded avatars come as a
 * path on the realm; Gravatar ones are absolute already.
 */
export const resolveAvatarUrl = (
  realmUrl: string,
  avatarUrl: string | null,
): string | null => {
  if (!avatarUrl) return null;
  try {
    return new URL(avatarUrl, `${realmUrl}/`).toString();
  } catch {
    return null;
  }
};
