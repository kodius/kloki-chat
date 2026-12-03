import Animated, { FadeIn } from "react-native-reanimated";

const DURATION = 260;

/** Lets what it holds come in softly instead of all at once. */
export const ScreenFade = (props: React.PropsWithChildren) => (
  <Animated.View entering={FadeIn.duration(DURATION)} style={{ flex: 1 }}>
    {props.children}
  </Animated.View>
);

/**
 * Screens that hold a navigator, which fades its own screens, and the ones
 * the system brings in its own way (a sheet, the lightbox's fade).
 */
const UNFADED = new Set([
  "index",
  "(auth)",
  "account/[accountId]",
  "(tabs)",
  "(sheet)",
  "lightbox",
  "message-actions",
]);

/** A stack's `screenLayout`: every screen's content fades in as it opens. */
export const fadeScreenLayout = (props: {
  route: { name: string };
  children: React.ReactElement;
}) =>
  UNFADED.has(props.route.name) ? (
    props.children
  ) : (
    <ScreenFade>{props.children}</ScreenFade>
  );
