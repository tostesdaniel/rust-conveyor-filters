"use client";

import {
  useCallback,
  useMemo,
  type ComponentProps,
  type ReactNode,
} from "react";
import {
  SignInButton as ClerkSignInButton,
  SignUpButton as ClerkSignUpButton,
  useClerk,
  UserButton,
  useUser,
} from "@clerk/nextjs";
import { UserRoundIcon } from "lucide-react";

import { withSeenTour } from "@/lib/tours";

export type VerifiedType = "official" | "content_creator" | "contributor";

export interface Entitlements {
  isSubscriber: boolean;
  isDonator: boolean;
  isLegacyDonator: boolean;
  isServerBooster: boolean;
  isAdFree: boolean;
  verifiedType: VerifiedType | null;
}

export interface CurrentUser {
  id: string;
  username: string | null;
  displayName: string;
  avatarUrl: string;
  email: string | null;
  hasDiscord: boolean;
  entitlements: Entitlements;
  seenTours: readonly string[];
}

export type CurrentUserState =
  | { isLoaded: false; isSignedIn: false; user: null }
  | { isLoaded: true; isSignedIn: false; user: null }
  | { isLoaded: true; isSignedIn: true; user: CurrentUser };

type ClerkUser = NonNullable<ReturnType<typeof useUser>["user"]>;

function toCurrentUser(user: ClerkUser): CurrentUser {
  const meta = user.publicMetadata as UserPublicMetadata;
  const discord = user.externalAccounts.find(
    (account) => account.provider === "discord",
  );
  const username = user.username ?? null;

  return {
    id: user.id,
    username,
    displayName: discord?.username || username || "",
    avatarUrl: user.imageUrl,
    email: user.primaryEmailAddress?.emailAddress ?? null,
    hasDiscord: !!discord,
    entitlements: {
      isSubscriber: !!meta.isSubscriber,
      isDonator: !!meta.isDonator,
      isLegacyDonator: !!meta.isLegacyDonator,
      isServerBooster: !!meta.isServerBooster,
      isAdFree: !!meta.isAdFree,
      verifiedType: meta.verifiedType ?? null,
    },
    seenTours: (user.unsafeMetadata as UserUnsafeMetadata).seenTours ?? [],
  };
}

export function useCurrentUser(): CurrentUserState {
  const { isLoaded, isSignedIn, user } = useUser();
  const current = useMemo(() => (user ? toCurrentUser(user) : null), [user]);

  if (!isLoaded) return { isLoaded: false, isSignedIn: false, user: null };
  if (!isSignedIn || !current) {
    return { isLoaded: true, isSignedIn: false, user: null };
  }
  return { isLoaded: true, isSignedIn: true, user: current };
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
  /** Where to land after signing in or up, when the visitor had no destination. */
  redirectUrl?: string;
};

export function SignInButton({
  redirectUrl,
  children = "Sign in",
  ...props
}: AuthButtonProps) {
  return (
    <ClerkSignInButton
      fallbackRedirectUrl={redirectUrl}
      signUpFallbackRedirectUrl={redirectUrl}
    >
      <button type='button' {...props}>
        {children}
      </button>
    </ClerkSignInButton>
  );
}

export function SignUpButton({
  redirectUrl,
  children = "Sign up",
  ...props
}: AuthButtonProps) {
  return (
    <ClerkSignUpButton
      fallbackRedirectUrl={redirectUrl}
      signInFallbackRedirectUrl={redirectUrl}
    >
      <button type='button' {...props}>
        {children}
      </button>
    </ClerkSignUpButton>
  );
}

export function UserMenu() {
  const { user } = useCurrentUser();

  if (!user) return null;

  return (
    <UserButton>
      <UserButton.MenuItems>
        <UserButton.Link
          label='Public Profile'
          labelIcon={<UserRoundIcon className='size-4' />}
          href={`/users/${user.username}`}
        />
      </UserButton.MenuItems>
    </UserButton>
  );
}

export function useOpenAccountSettings(): () => void {
  const { openUserProfile } = useClerk();
  return useCallback(() => openUserProfile(), [openUserProfile]);
}

export function useMarkTourSeen(): (tour: string) => void {
  const { user } = useUser();
  return useCallback(
    (tour: string) => {
      if (!user) return;
      void user
        .update({ unsafeMetadata: withSeenTour(user.unsafeMetadata, tour) })
        .catch((error: unknown) => {
          console.error("Failed to save tour progress:", error);
        });
    },
    [user],
  );
}
