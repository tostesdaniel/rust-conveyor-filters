"use client";

import Link from "next/link";
import { LEGACY_SIGN_IN_PATH, STEAM_GATE_PATH } from "@/auth/gate";
import {
  legacySignInEndDate,
  showLegacySignInBanner,
  type LegacyBannerViewer,
} from "@/auth/legacy/banner";

import { useCurrentUser } from "@/components/auth/session";

const ENDS_AT = legacySignInEndDate(
  process.env.NEXT_PUBLIC_LEGACY_SIGN_IN_ENDS_AT,
);

export function LegacySignInBanner() {
  const { isLoaded, isSignedIn, user } = useCurrentUser();
  const viewer: LegacyBannerViewer = !isLoaded
    ? "loading"
    : !isSignedIn
      ? "signed-out"
      : user.hasSteam
        ? "has-steam"
        : "needs-steam";

  if (!ENDS_AT || !showLegacySignInBanner(ENDS_AT, viewer)) return null;

  const endDate = ENDS_AT.toLocaleDateString(undefined, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  return (
    <div
      role='status'
      className='border-b bg-muted px-4 py-2.5 text-center text-xs/6 sm:text-sm/6'
    >
      Signing in with Google, Discord or an email code ends on {endDate}.{" "}
      <Link
        href={viewer === "signed-out" ? LEGACY_SIGN_IN_PATH : STEAM_GATE_PATH}
        className='font-semibold underline underline-offset-4'
      >
        Link your Steam account
      </Link>{" "}
      before then to keep your filters.
    </div>
  );
}
