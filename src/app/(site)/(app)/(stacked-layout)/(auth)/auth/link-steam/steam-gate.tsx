"use client";

import { useState } from "react";
import { authClient } from "@/auth/client";
import { STEAM_GATE_PATH } from "@/auth/gate";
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

export function SteamGate({ error }: { error: string | null }) {
  const [pending, setPending] = useState<"link" | "sign-out" | null>(null);

  return (
    <Card>
      <CardHeader className='text-center'>
        <CardTitle className='text-xl'>
          Link your Steam account to continue
        </CardTitle>
        <CardDescription>
          Rust Conveyor Filters now signs in with Steam. Link the Steam account
          you play Rust on and your filters, categories and bookmarks stay with
          this account. After that you sign in with Steam.
        </CardDescription>
      </CardHeader>
      <CardContent className='flex flex-col gap-4'>
        {error && (
          <Alert variant='destructive'>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <Button
          disabled={pending !== null}
          onClick={() => {
            setPending("link");
            void authClient.steam
              .link({ callbackURL: "/", errorCallbackURL: STEAM_GATE_PATH })
              .then(({ error }) => {
                if (error) setPending(null);
              });
          }}
        >
          {pending === "link" && (
            <Loader2Icon className='animate-spin' aria-hidden />
          )}
          Link Steam
        </Button>
        <Button
          variant='outline'
          disabled={pending !== null}
          onClick={() => {
            setPending("sign-out");
            void authClient.signOut().then(({ error }) => {
              if (error) setPending(null);
              else window.location.assign("/");
            });
          }}
        >
          {pending === "sign-out" && (
            <Loader2Icon className='animate-spin' aria-hidden />
          )}
          Sign out
        </Button>
      </CardContent>
    </Card>
  );
}
