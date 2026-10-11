// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useCurrentUser } from "./session";

const mocks = vi.hoisted(() => ({ useUser: vi.fn() }));

vi.mock("@clerk/nextjs", () => ({ useUser: mocks.useUser }));

function clerkUser(overrides: Record<string, unknown> = {}) {
  return {
    id: "user_1",
    username: "oven-lord",
    firstName: "Jane",
    lastName: "Doe",
    fullName: "Jane Doe",
    imageUrl: "https://img.example/avatar.png",
    primaryEmailAddress: { emailAddress: "jane@example.com" },
    externalAccounts: [],
    publicMetadata: {},
    unsafeMetadata: {},
    ...overrides,
  };
}

beforeEach(() => {
  mocks.useUser.mockReset();
});

describe("useCurrentUser", () => {
  it("reports loading before the session is known", () => {
    mocks.useUser.mockReturnValue({ isLoaded: false, isSignedIn: undefined });

    const { result } = renderHook(() => useCurrentUser());

    expect(result.current).toEqual({
      isLoaded: false,
      isSignedIn: false,
      user: null,
    });
  });

  it("reports a signed-out visitor", () => {
    mocks.useUser.mockReturnValue({
      isLoaded: true,
      isSignedIn: false,
      user: null,
    });

    const { result } = renderHook(() => useCurrentUser());

    expect(result.current).toEqual({
      isLoaded: true,
      isSignedIn: false,
      user: null,
    });
  });

  it("describes a signed-in user without a Discord account", () => {
    mocks.useUser.mockReturnValue({
      isLoaded: true,
      isSignedIn: true,
      user: clerkUser({ unsafeMetadata: { seenTours: ["tour-a"] } }),
    });

    const { result } = renderHook(() => useCurrentUser());

    expect(result.current).toEqual({
      isLoaded: true,
      isSignedIn: true,
      user: {
        id: "user_1",
        username: "oven-lord",
        displayName: "oven-lord",
        avatarUrl: "https://img.example/avatar.png",
        email: "jane@example.com",
        hasDiscord: false,
        hasSteam: false,
        entitlements: {
          isSubscriber: false,
          isDonator: false,
          isLegacyDonator: false,
          isServerBooster: false,
          isAdFree: false,
          verifiedType: null,
        },
        seenTours: ["tour-a"],
      },
    });
  });

  it("uses the Discord name as Display name and never the Google name", () => {
    mocks.useUser.mockReturnValue({
      isLoaded: true,
      isSignedIn: true,
      user: clerkUser({
        externalAccounts: [
          { provider: "google", username: undefined, firstName: "Jane" },
          { provider: "discord", username: "jane_discord" },
        ],
      }),
    });

    const { result } = renderHook(() => useCurrentUser());

    expect(result.current.user).toMatchObject({
      displayName: "jane_discord",
      hasDiscord: true,
    });
  });

  it("reads every entitlement flag", () => {
    mocks.useUser.mockReturnValue({
      isLoaded: true,
      isSignedIn: true,
      user: clerkUser({
        publicMetadata: {
          isSubscriber: true,
          isDonator: true,
          isLegacyDonator: true,
          isServerBooster: true,
          isAdFree: true,
          verifiedType: "content_creator",
          paynowCustomerId: "cus_1",
        },
      }),
    });

    const { result } = renderHook(() => useCurrentUser());

    expect(result.current.user?.entitlements).toEqual({
      isSubscriber: true,
      isDonator: true,
      isLegacyDonator: true,
      isServerBooster: true,
      isAdFree: true,
      verifiedType: "content_creator",
    });
  });

  it("keeps the same user object while the session is unchanged", () => {
    const user = clerkUser();
    mocks.useUser.mockReturnValue({ isLoaded: true, isSignedIn: true, user });

    const { result, rerender } = renderHook(() => useCurrentUser());
    const first = result.current.user;
    rerender();

    expect(result.current.user).toBe(first);
  });
});
