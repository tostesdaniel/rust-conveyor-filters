"use client";

import { useCurrentUser } from "@/components/auth/session";

export function useIsDonator(): boolean {
  return useCurrentUser().user?.entitlements.isDonator ?? false;
}
