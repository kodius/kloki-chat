import { Redirect } from "expo-router";

// `konvo://kloki-login?realm=…&token=…`, from Kloki GO and from the web
// sign-in. Until the sign-in flow handles it, the link just opens the app.
export default function KlokiLogin() {
  return <Redirect href="/sign-in" />;
}
