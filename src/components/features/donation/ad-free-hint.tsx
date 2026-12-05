"use client";

import { useEffect } from "react";
import { useUser } from "@clerk/nextjs";

import { useIsAdFree } from "@/hooks/use-is-ad-free";

const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

// The root layout reads this cookie before first paint to hide ad-free promos.
export function AdFreeHint() {
  const { isLoaded } = useUser();
  const isAdFree = useIsAdFree();

  useEffect(() => {
    if (!isLoaded) return;
    document.cookie = isAdFree
      ? `ad_free=1; path=/; max-age=${COOKIE_MAX_AGE}; samesite=lax`
      : "ad_free=; path=/; max-age=0; samesite=lax";
    document.documentElement.toggleAttribute("data-ad-free", isAdFree);
  }, [isLoaded, isAdFree]);

  return null;
}
