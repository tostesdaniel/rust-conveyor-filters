import { STEAM_REQUIRED } from "@/auth/gate";
import { TRPCClientError } from "@trpc/client";
import { describe, expect, it, vi } from "vitest";

import { createQueryClient } from "./query-client";

function trpcError(message: string, code: string, httpStatus: number) {
  return TRPCClientError.from({
    error: {
      message,
      code: -32603,
      data: { code, httpStatus },
    },
  });
}

describe("Steam gate on the client", () => {
  it("sends the user to the gate when a query gets STEAM_REQUIRED", async () => {
    const onSteamRequired = vi.fn();
    const client = createQueryClient({ onSteamRequired });

    await client
      .fetchQuery({
        queryKey: ["mine"],
        queryFn: () =>
          Promise.reject(trpcError(STEAM_REQUIRED, "FORBIDDEN", 403)),
      })
      .catch(() => undefined);

    expect(onSteamRequired).toHaveBeenCalledTimes(1);
  });

  it("sends the user to the gate when a mutation gets STEAM_REQUIRED", async () => {
    const onSteamRequired = vi.fn();
    const client = createQueryClient({ onSteamRequired });

    await client
      .getMutationCache()
      .build(client, {
        mutationFn: () =>
          Promise.reject(trpcError(STEAM_REQUIRED, "FORBIDDEN", 403)),
      })
      .execute(undefined)
      .catch(() => undefined);

    expect(onSteamRequired).toHaveBeenCalledTimes(1);
  });

  it("leaves other errors alone", async () => {
    const onSteamRequired = vi.fn();
    const client = createQueryClient({ onSteamRequired });

    await client
      .fetchQuery({
        queryKey: ["mine"],
        queryFn: () =>
          Promise.reject(
            trpcError("You do not own this filter", "FORBIDDEN", 403),
          ),
      })
      .catch(() => undefined);
    await client
      .fetchQuery({
        queryKey: ["other"],
        queryFn: () =>
          Promise.reject(trpcError(STEAM_REQUIRED, "UNAUTHORIZED", 401)),
      })
      .catch(() => undefined);

    expect(onSteamRequired).not.toHaveBeenCalled();
  });
});
