"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Server } from "lucide-react";

import { pineConfig } from "@/config/pine";
import { useIsAdFree } from "@/hooks/use-is-ad-free";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { rollPineBucket } from "@/components/features/filters/sidebar/pine-bucket";
import { SidebarDonateCard } from "@/components/features/filters/sidebar/sidebar-donate-card";

/** Donate card renders first so server and client markup match. */
export function SidebarPromoCard({ className }: { className?: string }) {
  const isAdFree = useIsAdFree();

  // Client-only per-visit roll for non-ad-free visitors. Stays `false` on SSR
  // and first paint so the donate card is the hydration-safe default; the real
  // roll lands in the effect below and crossfades Pine in for the chosen share.
  const [rolledPine, setRolledPine] = useState(false);
  useEffect(() => {
    setRolledPine(rollPineBucket(pineConfig.sidebarPineShare));
  }, []);

  const showPine = pineConfig.enabled && (isAdFree || rolledPine);
  const slot: "donate" | "pine" | "empty" = showPine
    ? "pine"
    : isAdFree
      ? "empty"
      : "donate";

  // The audience that reaches Pine, for analytics: supporters who always see it
  // vs. non-ad-free visitors rolled into the new discovery bridge.
  const audience: "adfree" | "rolled" = isAdFree ? "adfree" : "rolled";

  // Animate every swap *except* the first paint, so the SSR-default donate card
  // appears instantly while the later donate → Pine resolve crossfades in.
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
  }, []);

  if (slot === "empty") return null;

  return (
    <div
      key={slot}
      className={cn(mounted.current && "transition-opacity duration-150 ease-out-strong starting:opacity-0")}
    >
      {slot === "donate" ? (
        <SidebarDonateCard className={className} />
      ) : (
        <SidebarPineCard className={className} audience={audience} />
      )}
    </div>
  );
}

function SidebarPineCard({
  className,
  audience,
}: {
  className?: string;
  audience: "adfree" | "rolled";
}) {
  const { heading, pitch, ctaLabel } = pineConfig.copy.sidebar;

  return (
    <div
      className={cn(
        "relative rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm",
        className,
      )}
    >
      <span className='absolute top-2 right-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-medium text-white'>
        {pineConfig.copy.sponsoredLabel}
      </span>
      <div className='flex items-center gap-2 pr-16 font-semibold text-foreground'>
        <Server className='size-4 text-primary' />
        <span>{heading}</span>
      </div>
      <p className='mt-1 text-xs leading-snug text-muted-foreground'>{pitch}</p>
      <Link
        href='/hosting'
        data-rybbit-event='pine_promo_clicked'
        data-rybbit-prop-placement='sidebar'
        data-rybbit-prop-audience={audience}
        className={cn(
          buttonVariants({ size: "sm" }),
          "mt-2 h-8 w-full gap-1.5 text-xs font-medium",
        )}
      >
        {ctaLabel}
      </Link>
    </div>
  );
}
