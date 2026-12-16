"use client";

import { useSearchParams } from "next/navigation";
import { authClient } from "@/auth/client";

import { Button } from "@/components/ui/button";

export function AdminSignIn() {
  const error = useSearchParams().get("error");

  return (
    <div className='mx-auto flex w-full max-w-sm flex-col gap-4 py-16'>
      <h1 className='text-2xl font-semibold'>Admin</h1>
      {error && <p className='text-destructive'>Sign-in failed: {error}</p>}
      <Button
        onClick={() =>
          authClient.signIn.steam({
            callbackURL: "/admin",
            errorCallbackURL: "/admin",
          })
        }
      >
        Sign in through Steam
      </Button>
    </div>
  );
}
