"use client";

import { Button } from "@/components/ui/button";
import { SignInButton } from "@/components/auth/auth-buttons";
import { AuthLoading, SignedIn, SignedOut } from "@/components/auth/session";
import { UserMenu } from "@/components/auth/user-menu";

export function HeaderAuth() {
  return (
    <div className='ml-2 flex h-9 w-auto items-center'>
      <AuthLoading>
        <span aria-hidden='true' className='header-auth-placeholder bg-muted' />
      </AuthLoading>
      <SignedOut>
        <Button
          variant='default'
          className='hidden w-17 min-[800px]:inline-flex'
          render={<SignInButton redirectUrl='/my-filters' />}
        />
      </SignedOut>
      <SignedIn>
        <UserMenu />
      </SignedIn>
    </div>
  );
}
