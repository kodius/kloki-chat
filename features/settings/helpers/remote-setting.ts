/**
 * A setting that lives on the server, shown as the user last set it while
 * the request is out.
 *
 * The value to show is what was asked for, until the server's own value
 * catches up with it or the request fails; then it is the server's again.
 * So a tap shows at once, and a refused change goes back by itself.
 */
export type RemoteSettingState<T> = {
  /** What the user asked for and the server hasn't confirmed; null if nothing. */
  requested: { value: T } | null;
};

export const INITIAL_REMOTE_SETTING: RemoteSettingState<never> = {
  requested: null,
};

export const shownValue = <T>(
  state: RemoteSettingState<T>,
  serverValue: T,
): T => (state.requested ? state.requested.value : serverValue);

/** The user asked for a value. */
export const requestValue = <T>(value: T): RemoteSettingState<T> => ({
  requested: { value },
});

/**
 * The server's value changed, or a request ended. The request's value is
 * let go once the server has it, or once the request for it failed.
 */
export const settle = <T>(
  state: RemoteSettingState<T>,
  event: { kind: "server"; value: T } | { kind: "failed"; value: T },
): RemoteSettingState<T> => {
  if (!state.requested) return state;
  // An older request ending mustn't undo a newer one.
  if (!Object.is(state.requested.value, event.value)) return state;
  return { requested: null };
};
