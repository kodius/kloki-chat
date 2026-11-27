export type Environment = "staging" | "production";

const parseEnvironment = (raw: string | undefined): Environment =>
  raw === "production" ? "production" : "staging";

export const ENVIRONMENT: Environment = parseEnvironment(
  process.env.EXPO_PUBLIC_ENVIRONMENT,
);

export const IS_DEV_ENV = ENVIRONMENT !== "production";

// Missing is not silently tolerated — initHoneybadger logs a loud error and
// crash reporting stays off. The app still launches (same reasoning as the
// lazily-resolved API base URL: a missing env var must not brick startup).
export const HONEYBADGER_API_KEY = process.env.EXPO_PUBLIC_HONEYBADGER_API_KEY;
