import { Redirect, useLocalSearchParams } from "expo-router";

import { usePerAccountStore } from "@/features/account-store/hooks/use-per-account-store";
import { LightboxScreen } from "@/features/lightbox/components/lightbox-screen";
import { lightboxParamsFromQuery } from "@/features/lightbox/helpers/lightbox-params";

export default function Lightbox() {
  const query = useLocalSearchParams<Record<string, string>>();
  const store = usePerAccountStore();
  const media = lightboxParamsFromQuery(query);

  if (!media) return <Redirect href={`/account/${store.accountId}`} />;
  return <LightboxScreen media={media} />;
}
