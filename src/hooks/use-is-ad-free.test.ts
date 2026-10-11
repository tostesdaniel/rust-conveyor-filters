// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { Entitlements } from "@/components/auth/session";

import { useIsAdFree } from "./use-is-ad-free";
import { useIsDonator } from "./use-is-donator";

const mocks = vi.hoisted(() => ({ useCurrentUser: vi.fn() }));

vi.mock("@/components/auth/session", () => ({
  useCurrentUser: mocks.useCurrentUser,
}));

const NONE: Entitlements = {
  isSubscriber: false,
  isDonator: false,
  isLegacyDonator: false,
  isServerBooster: false,
  isAdFree: false,
  verifiedType: null,
};

function signInWith(entitlements: Partial<Entitlements>) {
  mocks.useCurrentUser.mockReturnValue({
    isLoaded: true,
    isSignedIn: true,
    user: { entitlements: { ...NONE, ...entitlements } },
  });
}

describe("useIsAdFree", () => {
  it("is false for a signed-out visitor", () => {
    mocks.useCurrentUser.mockReturnValue({
      isLoaded: true,
      isSignedIn: false,
      user: null,
    });

    expect(renderHook(() => useIsAdFree()).result.current).toBe(false);
  });

  it.each([
    ["a subscriber", { isSubscriber: true }],
    ["a legacy donator", { isLegacyDonator: true }],
    ["a Server booster", { isServerBooster: true }],
    ["a manual ad-free grant", { isAdFree: true }],
  ])("is true for %s", (_, entitlements) => {
    signInWith(entitlements);

    expect(renderHook(() => useIsAdFree()).result.current).toBe(true);
  });

  it("is false for a donator, who only gets the badge", () => {
    signInWith({ isDonator: true });

    expect(renderHook(() => useIsAdFree()).result.current).toBe(false);
  });
});

describe("useIsDonator", () => {
  it("follows the Donator flag", () => {
    signInWith({ isDonator: true });
    expect(renderHook(() => useIsDonator()).result.current).toBe(true);

    signInWith({ isSubscriber: true });
    expect(renderHook(() => useIsDonator()).result.current).toBe(false);
  });
});
