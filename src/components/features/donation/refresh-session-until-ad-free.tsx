"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";

import { useIsAdFree } from "@/hooks/use-is-ad-free";
import { useRefreshSession } from "@/components/auth/session";

const POLL_MS = 3000;
const GIVE_UP_MS = 60_000;

// The PayNow webhook can land a few seconds after checkout closes.
export function RefreshSessionUntilAdFree() {
  const refresh = useRefreshSession();
  const isAdFree = useIsAdFree();

  useEffect(() => {
    if (isAdFree) return;
    void refresh();
    const poll = window.setInterval(() => void refresh(), POLL_MS);
    const stop = window.setTimeout(() => window.clearInterval(poll), GIVE_UP_MS);
    return () => {
      window.clearInterval(poll);
      window.clearTimeout(stop);
    };
  }, [isAdFree, refresh]);

  return null;
}

export function CheckoutReturnRefresh() {
  const succeeded = useSearchParams().get("checkout") === "success";
  return succeeded ? <RefreshSessionUntilAdFree /> : null;
}
