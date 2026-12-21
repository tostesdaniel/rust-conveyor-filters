"use client";

import { useEffect } from "react";

import { useConsentTool } from "@/hooks/use-consent-tool";

// Matches the Internal ID of the custom consent in the NitroPay dashboard.
const GA_CONSENT_ID = "ga";

// gtag only accepts an `arguments` object, not an array.
function gtag(..._args: unknown[]) {
  // eslint-disable-next-line prefer-rest-params
  (window.dataLayer ??= []).push(arguments);
}

export function ConsentSync() {
  const hasConsentTool = useConsentTool();

  useEffect(() => {
    if (!hasConsentTool) return;

    window.__tcfapi?.("addEventListener", 2, (data, success) => {
      if (!success || data.eventStatus === "cmpuishown") return;
      window.__tcfapi?.(
        "hasCustomConsent",
        2,
        (granted) =>
          gtag("consent", "update", {
            analytics_storage: granted === true ? "granted" : "denied",
          }),
        GA_CONSENT_ID,
      );
    });
  }, [hasConsentTool]);

  return null;
}
