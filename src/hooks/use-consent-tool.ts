"use client";

import { useEffect, useState } from "react";

const POLL_INTERVAL_MS = 500;
const MAX_WAIT_MS = 5000;

/**
 * Whether NitroPay's consent tool loaded, which it only does for EU visitors
 * without an ad blocker. Null until that's known.
 */
export function useConsentTool(): boolean | null {
  const [present, setPresent] = useState<boolean | null>(null);

  useEffect(() => {
    const startedAt = Date.now();
    const interval = window.setInterval(() => {
      if (typeof window.__tcfapi === "function") {
        window.clearInterval(interval);
        setPresent(true);
      } else if (Date.now() - startedAt >= MAX_WAIT_MS) {
        window.clearInterval(interval);
        setPresent(false);
      }
    }, POLL_INTERVAL_MS);

    return () => window.clearInterval(interval);
  }, []);

  return present;
}
