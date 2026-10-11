"use client";

import { useSearchParams } from "next/navigation";
import { authClient } from "@/auth/client";

import { Button } from "@/components/ui/button";

export function SteamSignInTracer() {
  const { data, isPending } = authClient.useSession();
  const error = useSearchParams().get("error");

  if (isPending) return <p className='text-muted-foreground'>Loading…</p>;

  return (
    <div className='flex flex-col gap-4'>
      {error && <p className='text-destructive'>Sign-in failed: {error}</p>}
      {data ? (
        <>
          <dl className='grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm'>
            <dt>Display name</dt>
            <dd>{data.user.name}</dd>
            <dt>Username</dt>
            <dd>{data.user.username}</dd>
            <dt>SteamID</dt>
            <dd>{data.user.steamId}</dd>
            <dt>Email</dt>
            <dd>{data.user.email}</dd>
          </dl>
          {data.user.image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={data.user.image} alt='' className='size-16 rounded' />
          )}
          <Button variant='outline' onClick={() => authClient.signOut()}>
            Sign out
          </Button>
        </>
      ) : (
        <Button
          onClick={() =>
            authClient.signIn.steam({
              callbackURL: "/dev/steam-sign-in",
              errorCallbackURL: "/dev/steam-sign-in",
            })
          }
        >
          Sign in through Steam
        </Button>
      )}
    </div>
  );
}
