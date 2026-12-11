import { QueryClient } from "@tanstack/react-query";

import { ApiError } from "./api";

const MAX_RETRIES = 3;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // A 4xx means the request itself is wrong, so trying again can't help.
      retry: (failureCount, error) =>
        !(error instanceof ApiError && error.status < 500) &&
        failureCount < MAX_RETRIES,
    },
  },
});
