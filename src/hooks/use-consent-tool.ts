"use client";

import { useEffect, useState } from "react";

const POLL_INTERVAL_MS = 500;
const FALLBACK_AFTER_MS = 5000;
const GIVE_UP_AFTER_MS = 60_000;

/**
 * Whether NitroPay's consent tool loaded, which it only does for EU visitors
 * without an ad blocker. Null until that's known. False can still turn true if
 * NitroPay loads late.
 */
export function useConsentTool(): boolean | null {
  const [present, setPresent] = useState<boolean | null>(null);

  useEffect(() => {
    const startedAt = Date.now();
    const interval = window.setInterval(() => {
      if (typeof window.__tcfapi === "function") {
        window.clearInterval(interval);
        setPresent(true);
        return;
      }
      const waited = Date.now() - startedAt;
      if (waited >= FALLBACK_AFTER_MS) setPresent(false);
      if (waited >= GIVE_UP_AFTER_MS) window.clearInterval(interval);
    }, POLL_INTERVAL_MS);

    return () => window.clearInterval(interval);
  }, []);

  return present;
}
