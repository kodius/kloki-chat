# React — React Query

## Use React Query for all client-side fetching and mutations

Use `@tanstack/react-query` for all client-side data fetching and mutations. Do not use raw `fetch` in `useEffect`, SWR, or hand-rolled state management for async operations.

## Extend library types, don't re-declare

When a custom query hook accepts React Query options (like `enabled`, `select`, `staleTime`, etc.), use `Partial<UseQueryOptions<TData, Error>>` as the props type. The hook provides `queryKey` and `queryFn` and spreads caller options on top. Never manually re-declare options that already exist in the library type.

## Export query keys

Every query hook must export its query key as a named `const` (e.g. `getExercisesQueryKey`) so callers can use it for invalidation, prefetching, or cache reads.

```tsx
// ✓ correct — full query hook example
import {
  useQuery,
  type UseQueryOptions,
  type UseQueryResult,
} from "@tanstack/react-query";

import { getExercisesAction } from "@/features/exercises/actions/exercise-actions";
import type { Exercise } from "@/features/exercises/types/exercise";

export const getExercisesQueryKey = ["exercises"];

export const useGetExercises = (
  options?: Partial<UseQueryOptions<Exercise[], Error>>,
): UseQueryResult<Exercise[], Error> =>
  useQuery<Exercise[], Error>({
    queryKey: getExercisesQueryKey,
    queryFn: getExercisesAction,
    ...options,
  });
```

## Render query state through one resolver component — never inline the ternary

Never branch on `isLoading` / `isError` / empty at the call site. Every surface that renders a query funnels through a single shared `QueryResolver` that owns the spinner, the error block, the empty fallback, and the reveal animation.

Inlined, the chain gets copy-pasted into every card and screen and then drifts: copies silently omit the error branch, so a failed request falls through to the empty state and the screen claims "No items" when the request actually 500'd. Behind one component, adding a retry button, an error report, or a skeleton covers the whole app at once.

Build the resolver once per project, in the shared UI folder:

```tsx
type Props<TData> = {
  // Paged screens hand over an infinite query, so accept both result shapes.
  query: UseQueryResult<TData, Error> | UseInfiniteQueryResult<TData, Error>;
  // Render prop, so the data handed to callers is never `undefined`.
  children: (data: TData) => ReactNode;
  fallback?: ReactNode;
  error?: { title?: string; description?: string };
  isEmpty?: (data: TData) => boolean;
};

export const QueryResolver = <TData,>(props: Props<TData>) => {
  // Branch on `data === undefined`, NOT `isLoading`: a query that is still
  // disabled (`enabled: false`) is pending but not fetching, so `isLoading` is
  // false and the caller would fall through to `children` with no data.
  if (props.query.data === undefined) {
    return props.query.isError ? errorWithRetry : spinner;
  }
  ...
};
```

Stale data wins over a failed background refetch — render the error only when there is nothing to show, never hide a list the user already has. Default `isEmpty` to an empty-array check, since list endpoints are the common case.
