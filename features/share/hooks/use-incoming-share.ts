import { useRouter } from "expo-router";
import { useShareIntent } from "expo-share-intent";
import { useEffect } from "react";

import { sharedContentFrom } from "@/features/share/helpers/share-content";
import { pendingShare } from "@/features/share/store/pending-share";

/**
 * Takes what another app shares into this one and opens the screens that
 * send it. To be used once, at the root.
 */
export const useIncomingShare = (): void => {
  const router = useRouter();
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntent();

  useEffect(() => {
    if (!hasShareIntent) return;
    const content = sharedContentFrom(shareIntent);
    resetShareIntent();
    if (!content) return;
    pendingShare.set(content);
    router.push("/share");
  }, [hasShareIntent, shareIntent, resetShareIntent, router]);
};
