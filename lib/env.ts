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

/**
 * Kloki's web app, where "Sign in through Kloki" happens. Production unless
 * the build says otherwise, so a release can never point at dev by omission.
 */
export const KLOKI_WEB_HOST =
  process.env.EXPO_PUBLIC_KLOKI_WEB_HOST ?? "https://kloki.app";

/**
 * Kloki's own API, which lists a person's companies and issues the token
 * that signs in to a company's chat. Production unless the build says
 * otherwise, as above.
 */
export const KLOKI_API_HOST =
  process.env.EXPO_PUBLIC_KLOKI_API_HOST ?? "https://api.kloki.app";
