"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { useConsentTool } from "@/hooks/use-consent-tool";
import {
  isAnalyticsOptedOut,
  setAnalyticsOptOut,
} from "@/lib/privacy/analytics-opt-out";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export function PrivacyChoices() {
  const hasConsentTool = useConsentTool();
  const [analyticsOn, setAnalyticsOn] = useState(true);
  const [gpc, setGpc] = useState(false);
  const consentToolChecked = hasConsentTool !== null;

  useEffect(() => {
    setAnalyticsOn(!isAnalyticsOptedOut());
    setGpc(navigator.globalPrivacyControl === true);
  }, []);

  useEffect(() => {
    if (consentToolChecked) window.__uspapi?.("addLink", 1);
  }, [consentToolChecked]);

  return (
    <div className='mt-6 space-y-4 rounded-lg border p-4'>
      <div className='flex items-center justify-between gap-4'>
        <Label htmlFor='analytics-choice'>Allow analytics</Label>
        <Switch
          id='analytics-choice'
          checked={analyticsOn}
          onCheckedChange={(checked) => {
            if (!setAnalyticsOptOut(!checked)) {
              toast.error(
                "Your browser blocks site storage, so this choice can't be saved.",
              );
              return;
            }
            setAnalyticsOn(checked);
            window.location.reload();
          }}
        />
      </div>
      {hasConsentTool && (
        <Button
          type='button'
          variant='outline'
          onClick={() => window.__cmp?.("showModal")}
        >
          Change advertising consent
        </Button>
      )}
      {gpc && (
        <p className='text-sm text-muted-foreground'>
          Opt-out request honored. Your browser sends a Global Privacy Control
          signal.
        </p>
      )}
      <span data-ccpa-link='1' className='empty:hidden' />
    </div>
  );
}
