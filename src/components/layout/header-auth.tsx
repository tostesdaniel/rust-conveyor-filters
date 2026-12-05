"use client";

import { ClerkLoaded, ClerkLoading, Show, SignInButton } from "@clerk/nextjs";

import { Button } from "@/components/ui/button";
import { UserMenu } from "@/components/layout/user-menu";

export function HeaderAuth() {
  return (
    <div className='ml-2 flex h-9 w-auto items-center'>
      <ClerkLoading>
        <span aria-hidden='true' className='header-auth-placeholder bg-muted' />
      </ClerkLoading>
      <ClerkLoaded>
        <Show when='signed-out'>
          <Button
            variant='default'
            className='hidden w-17 min-[800px]:inline-flex'
            render={
              <SignInButton
                fallbackRedirectUrl='/my-filters'
                signUpFallbackRedirectUrl='/my-filters'
              />
            }
          />
        </Show>
        <Show when='signed-in'>
          <div className='flex size-7 rounded-full bg-muted'>
            <UserMenu />
          </div>
        </Show>
      </ClerkLoaded>
    </div>
  );
}
