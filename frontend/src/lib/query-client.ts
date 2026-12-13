import { QueryClient, type DefaultOptions } from "@tanstack/react-query";

const STALE_TIME_MS = 30_000;

export function createQueryClient(defaults: DefaultOptions = {}): QueryClient {
  return new QueryClient({
    defaultOptions: {
      ...defaults,
      queries: {
        staleTime: STALE_TIME_MS,
        retry: 1,
        refetchOnWindowFocus: false,
        ...defaults.queries,
      },
    },
  });
}
