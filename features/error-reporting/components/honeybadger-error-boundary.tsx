import { ErrorBoundary, type ErrorBoundaryProps } from "expo-router";
import { useEffect } from "react";

import { notifyHoneybadger } from "@/features/error-reporting/helpers/honeybadger";

// Honeybadger's automatic capture hooks the global JS error handler, which a
// React render error never reaches — the boundary swallows it first. So the
// boundary has to report it, then hand off to expo-router's default screen.
export const HoneybadgerErrorBoundary = (props: ErrorBoundaryProps) => {
  useEffect(() => {
    notifyHoneybadger(props.error);
  }, [props.error]);

  return <ErrorBoundary {...props} />;
};
