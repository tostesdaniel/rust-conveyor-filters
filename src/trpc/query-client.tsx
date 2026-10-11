import { STEAM_GATE_PATH, STEAM_REQUIRED } from "@/auth/gate";
import { type AppRouter } from "@/server/api/root";
import {
  defaultShouldDehydrateQuery,
  environmentManager,
  MutationCache,
  QueryCache,
  QueryClient,
} from "@tanstack/react-query";
import { isTRPCClientError } from "@trpc/client";
import SuperJSON from "superjson";

const MAX_RETRIES = 3;

function shouldRetry(failureCount: number, error: unknown) {
  if (environmentManager.isServer()) return false;

  const status = isTRPCClientError<AppRouter>(error)
    ? error.data?.httpStatus
    : undefined;
  if (status !== undefined && status >= 400 && status < 500) return false;

  return failureCount < MAX_RETRIES;
}

function isSteamRequired(error: unknown) {
  return (
    isTRPCClientError<AppRouter>(error) &&
    error.message === STEAM_REQUIRED &&
    error.data?.code === "FORBIDDEN"
  );
}

function goToSteamGate() {
  if (!environmentManager.isServer()) window.location.assign(STEAM_GATE_PATH);
}

export const createQueryClient = ({
  onSteamRequired = goToSteamGate,
}: { onSteamRequired?: () => void } = {}) => {
  const onError = (error: unknown) => {
    if (isSteamRequired(error)) onSteamRequired();
  };
  return new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        // With SSR, we usually want to set some default staleTime
        // above 0 to avoid refetching immediately on the client
        staleTime: 30 * 1000,
        retry: shouldRetry,
      },
      dehydrate: {
        serializeData: SuperJSON.serialize,
        shouldDehydrateQuery: (query) =>
          defaultShouldDehydrateQuery(query) ||
          query.state.status === "pending",
      },
      hydrate: {
        deserializeData: SuperJSON.deserialize,
      },
    },
  });
};
