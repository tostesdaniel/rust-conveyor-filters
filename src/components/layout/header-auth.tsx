"use client";

import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  AuthLoading,
  SignedIn,
  SignedOut,
  SignInButton,
  UserMenu,
} from "@/components/auth/session";

export function HeaderAuth() {
  return (
    <div className='ml-2 flex h-7 w-auto items-center'>
      <AuthLoading>
        <Loader2 className='size-5 animate-spin text-muted-foreground' />
      </AuthLoading>
      <SignedOut>
        <Button
          variant='default'
          className='hidden min-[800px]:block'
          render={<SignInButton redirectUrl='/my-filters' />}
        />
      </SignedOut>
      <SignedIn>
        <UserMenu />
      </SignedIn>
    </div>
  );
}
