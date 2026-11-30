// The app's entry. The handlers for pushes that arrive while the app is
// closed must be in place before the router starts, so they come first.
import "./features/push/background";
import "expo-router/entry";
