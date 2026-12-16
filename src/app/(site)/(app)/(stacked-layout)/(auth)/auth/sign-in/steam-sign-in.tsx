"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { authClient } from "@/auth/client";
import { LEGACY_SIGN_IN_PATH, SIGN_IN_PATH } from "@/auth/gate";
import { safeCallbackPath, steamSignInErrorMessage } from "@/auth/steam/messages";
import { SiSteam } from "@icons-pack/react-simple-icons";
import { Loader2Icon } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useCurrentUser } from "@/components/auth/session";

const DEFAULT_CALLBACK = "/my-filters";

export function SteamSignIn() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { isSignedIn } = useCurrentUser();
  const [pending, setPending] = useState(false);

  const callbackURL = safeCallbackPath(
    searchParams.get("redirect_url"),
    DEFAULT_CALLBACK,
  );
  const error = searchParams.get("error");

  useEffect(() => {
    if (isSignedIn) router.replace(callbackURL);
  }, [isSignedIn, callbackURL, router]);

  return (
    <Card>
      <CardHeader className='text-center'>
        <CardTitle className='text-xl'>Sign in</CardTitle>
        <CardDescription>
          Rust Conveyor Filters signs in with the Steam account you play Rust
          on. New here? Steam sign-in creates your account.
        </CardDescription>
      </CardHeader>
      <CardContent className='flex flex-col gap-6'>
        {error && (
          <Alert variant='destructive'>
            <AlertDescription>{steamSignInErrorMessage(error)}</AlertDescription>
          </Alert>
        )}
        <Button
          size='lg'
          disabled={pending}
          onClick={() => {
            setPending(true);
            void authClient.signIn
              .steam({
                callbackURL,
                errorCallbackURL: SIGN_IN_PATH,
              })
              .then(({ error }) => {
                if (error) setPending(false);
              });
          }}
        >
          {pending ? (
            <Loader2Icon className='animate-spin' aria-hidden />
          ) : (
            <SiSteam aria-hidden />
          )}
          Sign in through Steam
        </Button>
        <p className='text-center text-sm text-muted-foreground'>
          Signed in another way before?{" "}
          <Link
            href={LEGACY_SIGN_IN_PATH}
            className='font-medium text-foreground underline underline-offset-4'
          >
            Sign in the old way
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
