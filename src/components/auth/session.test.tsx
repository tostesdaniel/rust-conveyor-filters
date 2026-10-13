// @vitest-environment jsdom
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useCurrentUser } from "./session";

const mocks = vi.hoisted(() => ({
  useSession: vi.fn(),
  listAccounts: vi.fn(),
}));

vi.mock("@/auth/client", () => ({
  authClient: {
    useSession: mocks.useSession,
    listAccounts: mocks.listAccounts,
  },
}));

function sessionUser(overrides: Record<string, unknown> = {}) {
  return {
    id: "user_1",
    name: "OvenLord",
    email: "76561198000000001@steam.placeholder.invalid",
    emailVerified: false,
    image: "https://avatars.steamstatic.com/abc_full.jpg",
    username: "oven-lord",
    steamId: "76561198000000001",
    isSubscriber: false,
    isDonator: false,
    isLegacyDonator: false,
    isServerBooster: false,
    isAdFree: false,
    verifiedType: null,
    seenTours: [],
    ...overrides,
  };
}

function signedIn(user = sessionUser()) {
  const data = { session: { id: "s1", userId: user.id }, user };
  mocks.useSession.mockReturnValue({ data, isPending: false });
  return data;
}

function linkedAccounts(...providerIds: string[]) {
  mocks.listAccounts.mockResolvedValue({
    data: providerIds.map((providerId, i) => ({
      id: `acc_${i}`,
      providerId,
      accountId: `${providerId}-id`,
    })),
    error: null,
  });
}

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

async function loadedUser() {
  const { result } = renderHook(() => useCurrentUser(), { wrapper });
  await waitFor(() => expect(result.current.isLoaded).toBe(true));
  return result.current.user;
}

beforeEach(() => {
  mocks.useSession.mockReset();
  mocks.listAccounts.mockReset();
  linkedAccounts("steam");
});

describe("useCurrentUser", () => {
  it("reports loading before the session is known", () => {
    mocks.useSession.mockReturnValue({ data: null, isPending: true });

    const { result } = renderHook(() => useCurrentUser(), { wrapper });

    expect(result.current).toEqual({
      isLoaded: false,
      isSignedIn: false,
      user: null,
    });
  });

  it("reports a signed-out visitor", () => {
    mocks.useSession.mockReturnValue({ data: null, isPending: false });

    const { result } = renderHook(() => useCurrentUser(), { wrapper });

    expect(result.current).toEqual({
      isLoaded: true,
      isSignedIn: false,
      user: null,
    });
    expect(mocks.listAccounts).not.toHaveBeenCalled();
  });

  it("describes a signed-in Steam player", async () => {
    signedIn(sessionUser({ seenTours: ["tour-a"] }));

    expect(await loadedUser()).toEqual({
      id: "user_1",
      username: "oven-lord",
      displayName: "OvenLord",
      avatarUrl: "https://avatars.steamstatic.com/abc_full.jpg",
      email: null,
      hasDiscord: false,
      hasSteam: true,
      entitlements: {
        isSubscriber: false,
        isDonator: false,
        isLegacyDonator: false,
        isServerBooster: false,
        isAdFree: false,
        verifiedType: null,
      },
      seenTours: ["tour-a"],
    });
  });

  it("stays loading until the linked accounts are known", () => {
    signedIn();
    mocks.listAccounts.mockReturnValue(new Promise(() => {}));

    const { result } = renderHook(() => useCurrentUser(), { wrapper });

    expect(result.current.isLoaded).toBe(false);
  });

  it("uses the Discord name without Steam", async () => {
    signedIn(
      sessionUser({
        name: "jane_discord",
        steamId: null,
        email: "jane@example.com",
        emailVerified: true,
      }),
    );
    linkedAccounts("google", "discord");

    expect(await loadedUser()).toMatchObject({
      displayName: "jane_discord",
      email: "jane@example.com",
      hasDiscord: true,
      hasSteam: false,
    });
  });

  it("never uses a Google name", async () => {
    signedIn(sessionUser({ name: "Jane Doe", steamId: null }));
    linkedAccounts("google");

    expect(await loadedUser()).toMatchObject({
      displayName: "oven-lord",
      hasDiscord: false,
    });
  });

  it("leaves out an email that isn't verified", async () => {
    signedIn(sessionUser({ email: "jane@example.com", emailVerified: false }));
    linkedAccounts("steam");

    expect((await loadedUser())?.email).toBeNull();
  });

  it("reads every entitlement flag", async () => {
    signedIn(
      sessionUser({
        isSubscriber: true,
        isDonator: true,
        isLegacyDonator: true,
        isServerBooster: true,
        isAdFree: true,
        verifiedType: "content_creator",
      }),
    );

    expect((await loadedUser())?.entitlements).toEqual({
      isSubscriber: true,
      isDonator: true,
      isLegacyDonator: true,
      isServerBooster: true,
      isAdFree: true,
      verifiedType: "content_creator",
    });
  });

  it("keeps the same user object while the session is unchanged", async () => {
    const data = signedIn();
    mocks.useSession.mockImplementation(() => ({ data, isPending: false }));

    const { result, rerender } = renderHook(() => useCurrentUser(), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isLoaded).toBe(true));
    const first = result.current.user;
    rerender();

    expect(result.current.user).toBe(first);
  });
});
