"use client";

import { useCurrentUser } from "@/components/auth/session";

/** Donators get the badge only; every other entitlement also removes ads. */
export function useIsAdFree(): boolean {
  const { user } = useCurrentUser();
  if (!user) return false;

  const { isSubscriber, isLegacyDonator, isServerBooster, isAdFree } =
    user.entitlements;
  return isSubscriber || isLegacyDonator || isServerBooster || isAdFree;
}
