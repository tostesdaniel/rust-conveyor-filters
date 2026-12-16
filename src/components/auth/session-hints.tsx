"use client";

import { useEffect } from "react";

import { useIsAdFree } from "@/hooks/use-is-ad-free";
import { useCurrentUser } from "@/components/auth/session";

const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

function setHintCookie(name: string, on: boolean) {
  document.cookie = on
    ? `${name}=1; path=/; max-age=${COOKIE_MAX_AGE}; samesite=lax`
    : `${name}=; path=/; max-age=0; samesite=lax`;
}

// The root layout reads these cookies before first paint.
export function SessionHints() {
  const { isLoaded, isSignedIn } = useCurrentUser();
  const isAdFree = useIsAdFree();

  useEffect(() => {
    if (!isLoaded) return;
    setHintCookie("signed_in", isSignedIn);
    setHintCookie("ad_free", isAdFree);
    document.documentElement.dataset.auth = isSignedIn ? "in" : "out";
    document.documentElement.toggleAttribute("data-ad-free", isAdFree);
  }, [isLoaded, isSignedIn, isAdFree]);

  return null;
}
