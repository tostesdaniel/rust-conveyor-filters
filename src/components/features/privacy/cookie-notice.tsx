"use client";

import { useEffect } from "react";
import Link from "next/link";
import { toast } from "sonner";

import { useConsentTool } from "@/hooks/use-consent-tool";

const STORAGE_KEY = "cookie-notice-v1";
const TOAST_ID = "cookie-notice";

function wasSeen(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    localStorage.setItem(STORAGE_KEY, "1");
  } catch {}
}

export function CookieNotice() {
  const hasConsentTool = useConsentTool();

  useEffect(() => {
    if (hasConsentTool) toast.dismiss(TOAST_ID);
    if (hasConsentTool !== false || wasSeen()) return;

    toast("This site uses cookies", {
      id: TOAST_ID,
      duration: Infinity,
      description: (
        <>
          They keep you signed in, count visits and pay for the site through
          ads.{" "}
          <Link
            href='/cookie-policy'
            className='underline underline-offset-4 hover:text-foreground'
          >
            See the list or turn analytics off
          </Link>
          .
        </>
      ),
      action: { label: "OK", onClick: markSeen },
      onDismiss: markSeen,
    });
  }, [hasConsentTool]);

  return null;
}
