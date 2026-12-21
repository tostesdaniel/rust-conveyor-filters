"use client";

import { useEffect } from "react";

import { useConsentTool } from "@/hooks/use-consent-tool";

// Internal ID in the NitroPay dashboard. NitroPay grants the ID "ga" before the visitor chooses.
const GA_CONSENT_ID = "analytics";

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
      // "Reject all" clears this permission but leaves the custom consent on.
      const mayStore = data.purpose?.consents?.[1] === true;

      // NitroPay saves the choice right after this event fires.
      setTimeout(() => {
        window.__tcfapi?.(
          "hasCustomConsent",
          2,
          (granted) =>
            gtag("consent", "update", {
              analytics_storage:
                mayStore && granted === true ? "granted" : "denied",
            }),
          GA_CONSENT_ID,
        );
      });
    });
  }, [hasConsentTool]);

  return null;
}
