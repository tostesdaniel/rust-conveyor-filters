"use client";

import { useCallback, useMemo, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/auth/client";
import { ACCOUNT_SETTINGS_PATH } from "@/auth/gate";
import { verifiedEmailOf } from "@/auth/placeholder-email";
import { DISCORD_PROVIDER_ID } from "@/auth/providers";
import { useQuery } from "@tanstack/react-query";

import type { Entitlements } from "@/types/badges";
import { entitlementsOf } from "@/lib/badges";
import { displayNameOf } from "@/lib/display-name";
import { withSeenTour } from "@/lib/tours";

export interface CurrentUser {
  id: string;
  username: string | null;
  displayName: string;
  avatarUrl: string | null;
  email: string | null;
  hasDiscord: boolean;
  hasSteam: boolean;
  entitlements: Entitlements;
  seenTours: readonly string[];
}

export type CurrentUserState =
  | { isLoaded: false; isSignedIn: false; user: null }
  | { isLoaded: true; isSignedIn: false; user: null }
  | { isLoaded: true; isSignedIn: true; user: CurrentUser };

type SessionUser = NonNullable<
  ReturnType<typeof authClient.useSession>["data"]
>["user"];

/** Query key for the signed-in user's linked accounts. Invalidate it after linking or unlinking. */
export const LINKED_ACCOUNTS_QUERY_KEY = ["auth", "linked-accounts"] as const;

function useLinkedProviderIds(userId: string | null) {
  return useQuery({
    queryKey: [...LINKED_ACCOUNTS_QUERY_KEY, userId],
    queryFn: async () => {
      const { data, error } = await authClient.listAccounts();
      if (error) throw error;
      return data.map((account) => account.providerId);
    },
    enabled: userId !== null,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
}

function toCurrentUser(
  user: SessionUser,
  providerIds: readonly string[],
): CurrentUser {
  const hasDiscord = providerIds.includes(DISCORD_PROVIDER_ID);
  const hasSteam = !!user.steamId;
  const username = user.username ?? null;

  return {
    id: user.id,
    username,
    displayName: displayNameOf({ ...user, hasSteam, hasDiscord }) ?? "",
    avatarUrl: user.image ?? null,
    email: verifiedEmailOf(user),
    hasDiscord,
    hasSteam,
    entitlements: entitlementsOf(user),
    seenTours: user.seenTours ?? [],
  };
}

export function useCurrentUser(): CurrentUserState {
  const { data, isPending } = authClient.useSession();
  const sessionUser = data?.user ?? null;
  const accounts = useLinkedProviderIds(sessionUser?.id ?? null);
  const providerIds = accounts.data;
  const accountsSettled = !accounts.isPending || accounts.isError;

  const current = useMemo(
    () =>
      sessionUser && accountsSettled
        ? toCurrentUser(sessionUser, providerIds ?? [])
        : null,
    [sessionUser, accountsSettled, providerIds],
  );

  if (isPending) return { isLoaded: false, isSignedIn: false, user: null };
  if (!sessionUser) return { isLoaded: true, isSignedIn: false, user: null };
  if (!current) return { isLoaded: false, isSignedIn: false, user: null };
  return { isLoaded: true, isSignedIn: true, user: current };
}

export function useRefreshSession(): () => Promise<void> {
  const { refetch } = authClient.useSession();
  return useCallback(
    () => refetch({ query: { disableCookieCache: true } }),
    [refetch],
  );
}

export function SignedIn({ children }: { children: ReactNode }) {
  const { isSignedIn } = useCurrentUser();
  return isSignedIn ? children : null;
}

export function SignedOut({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn } = useCurrentUser();
  return isLoaded && !isSignedIn ? children : null;
}

export function AuthLoading({ children }: { children: ReactNode }) {
  const { isLoaded } = useCurrentUser();
  return isLoaded ? null : children;
}

export function useOpenAccountSettings(): () => void {
  const router = useRouter();
  return useCallback(() => router.push(ACCOUNT_SETTINGS_PATH), [router]);
}

export function useMarkTourSeen(): (tour: string) => void {
  const { user } = useCurrentUser();
  const seenTours = user?.seenTours;
  return useCallback(
    (tour: string) => {
      if (!seenTours || seenTours.includes(tour)) return;
      void authClient
        .updateUser({ seenTours: withSeenTour(seenTours, tour) })
        .then(({ error }) => {
          if (error) console.error("Failed to save tour progress:", error);
        });
    },
    [seenTours],
  );
}
