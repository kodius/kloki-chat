/**
 * The iOS share extension opens the app with a URL that is no route
 * (`kloki-chat://dataUrl=…`): `useIncomingShare` reads what was shared and
 * opens the share screens, so the router only has to start from home.
 */
export function redirectSystemPath({ path }: { path: string }): string {
  return path.includes("dataUrl=") ? "/" : path;
}
