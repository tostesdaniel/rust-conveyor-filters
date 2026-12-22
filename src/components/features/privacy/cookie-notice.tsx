"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { toast } from "sonner";

import { useConsentTool } from "@/hooks/use-consent-tool";
import { Toaster } from "@/components/ui/sonner";

const STORAGE_KEY = "cookie-notice-v1";
const TOAST_ID = "cookie-notice";
const TOASTER_ID = "cookie-notice";
const SLOT_VAR = "--cookie-notice-slot";
const SLOT_GAP_PX = 14;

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

function CookieNoticeText() {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const notice = ref.current?.closest<HTMLElement>("[data-sonner-toast]");
    if (!notice) return;

    const root = document.documentElement;
    const observer = new ResizeObserver(() => {
      root.style.setProperty(
        SLOT_VAR,
        `${notice.offsetHeight + SLOT_GAP_PX}px`,
      );
    });
    observer.observe(notice);

    return () => {
      observer.disconnect();
      root.style.removeProperty(SLOT_VAR);
    };
  }, []);

  return (
    <span ref={ref}>
      They keep you signed in, count visits and pay for the site through ads.{" "}
      <Link
        href='/cookie-policy'
        className='underline underline-offset-4 hover:text-foreground'
      >
        See the list or turn analytics off
      </Link>
      .
    </span>
  );
}

export function CookieNotice() {
  const hasConsentTool = useConsentTool();

  useEffect(() => {
    if (hasConsentTool) toast.dismiss(TOAST_ID);
    if (hasConsentTool !== false || wasSeen()) return;

    toast("This site uses cookies", {
      id: TOAST_ID,
      toasterId: TOASTER_ID,
      duration: Infinity,
      description: <CookieNoticeText />,
      action: { label: "OK", onClick: markSeen },
      onDismiss: markSeen,
    });
  }, [hasConsentTool]);

  return (
    <Toaster
      id={TOASTER_ID}
      containerAriaLabel='Cookie notice'
      hotkey={[]}
      className='toaster group [--cookie-notice-slot:0px]'
    />
  );
}
