import { createContext, useContext } from "react";

export const RecoveringContext = createContext(false);

/**
 * Whether the event stream is broken and being mended. What is on screen is
 * still the store's, but may be behind.
 */
export const useRecovering = (): boolean => useContext(RecoveringContext);
