"use client";

import {
  useCallback,
  useMemo,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { authClient } from "@/auth/client";
import { ACCOUNT_SETTINGS_PATH, SIGN_IN_PATH } from "@/auth/gate";
import { isPlaceholderEmail } from "@/auth/placeholder-email";
import { useQuery } from "@tanstack/react-query";
import { LogOutIcon, SettingsIcon, UserRoundIcon } from "lucide-react";

import type { Entitlements, VerifiedType } from "@/types/badges";
import { withSeenTour } from "@/lib/tours";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export interface CurrentUser {
  id: string;
  username: string | null;
  displayName: string;
  avatarUrl: string | null;
  /** The verified email donations are matched to; null without one. */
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
  const hasDiscord = providerIds.includes("discord");
  const hasSteam = !!user.steamId;
  const username = user.username ?? null;

  return {
    id: user.id,
    username,
    // Without Steam or Discord, `name` may be a Google name, which is never shown.
    displayName: (hasSteam || hasDiscord ? user.name : null) || username || "",
    avatarUrl: user.image ?? null,
    email:
      user.emailVerified && !isPlaceholderEmail(user.email) ? user.email : null,
    hasDiscord,
    hasSteam,
    entitlements: {
      isSubscriber: !!user.isSubscriber,
      isDonator: !!user.isDonator,
      isLegacyDonator: !!user.isLegacyDonator,
      isServerBooster: !!user.isServerBooster,
      isAdFree: !!user.isAdFree,
      verifiedType: (user.verifiedType as VerifiedType | null) ?? null,
    },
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

/** Reloads the signed-in user from the database, skipping the cached copy. */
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

type AuthButtonProps = ComponentProps<"button"> & {
  /** Where to land after signing in, when the visitor had no destination. */
  redirectUrl?: string;
};

export function signInHref(redirectUrl?: string) {
  return redirectUrl
    ? `${SIGN_IN_PATH}?redirect_url=${encodeURIComponent(redirectUrl)}`
    : SIGN_IN_PATH;
}

function AuthButton({ redirectUrl, onClick, ...props }: AuthButtonProps) {
  const router = useRouter();
  return (
    <button
      type='button'
      {...props}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) router.push(signInHref(redirectUrl));
      }}
    />
  );
}

export function SignInButton({
  children = "Sign in",
  ...props
}: AuthButtonProps) {
  return <AuthButton {...props}>{children}</AuthButton>;
}

export function SignUpButton({
  children = "Sign up",
  ...props
}: AuthButtonProps) {
  return <AuthButton {...props}>{children}</AuthButton>;
}

export function UserMenu() {
  const { user } = useCurrentUser();
  const router = useRouter();
  const pathname = usePathname();
  const [signingOut, setSigningOut] = useState(false);

  if (!user) return null;

  const signOut = () => {
    setSigningOut(true);
    void authClient.signOut().then(({ error }) => {
      setSigningOut(false);
      if (error) return;
      if (pathname.startsWith("/my-filters")) router.push("/");
      router.refresh();
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label='Open user menu'
        className='rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring'
      >
        <UserAvatar user={user} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='min-w-56'>
        <DropdownMenuGroup>
          <DropdownMenuLabel className='flex items-center gap-2 py-2'>
            <UserAvatar user={user} />
            <span className='flex min-w-0 flex-col'>
              <span className='truncate font-medium text-foreground'>
                {user.displayName}
              </span>
              {user.username && (
                <span className='truncate text-xs text-muted-foreground'>
                  @{user.username}
                </span>
              )}
            </span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          {user.username && (
            <DropdownMenuItem
              render={<Link href={`/users/${user.username}`} />}
            >
              <UserRoundIcon />
              My profile
            </DropdownMenuItem>
          )}
          <DropdownMenuItem render={<Link href={ACCOUNT_SETTINGS_PATH} />}>
            <SettingsIcon />
            Account settings
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={signingOut} onClick={signOut}>
          <LogOutIcon />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function UserAvatar({ user }: { user: CurrentUser }) {
  return (
    <Avatar>
      {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt='' />}
      <AvatarFallback>
        {user.displayName.slice(0, 1).toUpperCase()}
      </AvatarFallback>
    </Avatar>
  );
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
