"use client";

import { useState } from "react";
import Link from "next/link";
import { authClient } from "@/auth/client";
import { LEGACY_SIGN_IN_PATH } from "@/auth/gate";
import { useMutation } from "@tanstack/react-query";
import { Loader2Icon } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  USERNAME_ERROR_MESSAGES,
  UsernameField,
  useUsernameStatus,
} from "@/components/auth/username-field";

interface AuthError {
  code?: string;
  message?: string;
}

const HELD_IDENTITY_GONE = new Set([
  "STEAM_IDENTITY_EXPIRED",
  "STEAM_ACCOUNT_EXISTS",
]);

interface WelcomeScreenProps {
  name: string;
  image: string | null;
  suggestedUsername: string;
}

export function WelcomeScreen({
  name,
  image,
  suggestedUsername,
}: WelcomeScreenProps) {
  const [path, setPath] = useState<"new" | "existing" | null>(null);
  const [goneMessage, setGoneMessage] = useState<string | null>(null);

  if (goneMessage) return <SteamSignInAgain message={goneMessage} />;

  return (
    <Card>
      <CardHeader className='items-center text-center'>
        <Avatar className='mx-auto size-16'>
          {image && <AvatarImage src={image} alt='' />}
          <AvatarFallback>{name.slice(0, 1).toUpperCase()}</AvatarFallback>
        </Avatar>
        <CardTitle className='text-xl'>Welcome, {name}</CardTitle>
        <CardDescription>
          Is this your first time on Rust Conveyor Filters?
        </CardDescription>
      </CardHeader>
      <CardContent className='flex flex-col gap-6'>
        <div className='grid grid-cols-2 gap-2'>
          <Button
            variant={path === "new" ? "default" : "outline"}
            aria-pressed={path === "new"}
            onClick={() => setPath("new")}
          >
            I&apos;m new
          </Button>
          <Button
            variant={path === "existing" ? "default" : "outline"}
            aria-pressed={path === "existing"}
            onClick={() => setPath("existing")}
          >
            I already have an account
          </Button>
        </div>
        {path === "new" && (
          <NewAccountForm
            suggestedUsername={suggestedUsername}
            onHeldIdentityGone={setGoneMessage}
          />
        )}
        {path === "existing" && <ExistingAccount />}
      </CardContent>
    </Card>
  );
}

function NewAccountForm({
  suggestedUsername,
  onHeldIdentityGone,
}: {
  suggestedUsername: string;
  onHeldIdentityGone: (message: string) => void;
}) {
  const [username, setUsername] = useState(suggestedUsername);
  const status = useUsernameStatus(username);
  const createAccount = useMutation<unknown, AuthError, string>({
    mutationFn: async (chosen) => {
      const { data, error } = await authClient.steam.createAccount({
        username: chosen,
      });
      if (error) throw error;
      return data;
    },
    onError: (error) => {
      if (error.code && HELD_IDENTITY_GONE.has(error.code)) {
        onHeldIdentityGone(error.message ?? "Sign in through Steam again.");
      }
    },
  });

  const submitError =
    createAccount.isError && createAccount.variables === username
      ? (USERNAME_ERROR_MESSAGES[createAccount.error.code ?? ""] ??
        "Something went wrong. Try again.")
      : null;
  // The redirect plugin navigates away on success, so keep the form locked until it does.
  const busy = createAccount.isPending || createAccount.isSuccess;

  return (
    <form
      className='flex flex-col gap-4'
      onSubmit={(event) => {
        event.preventDefault();
        if (status.kind === "available") createAccount.mutate(username);
      }}
    >
      <UsernameField
        value={username}
        onValueChange={setUsername}
        status={status}
        submitError={submitError}
        disabled={busy}
      />
      <Button type='submit' disabled={status.kind !== "available" || busy}>
        {busy && <Loader2Icon className='animate-spin' aria-hidden />}
        Create my account
      </Button>
    </form>
  );
}

function ExistingAccount() {
  return (
    <div className='flex flex-col gap-4 text-sm'>
      <p className='text-muted-foreground'>
        Accounts made before Steam sign-in need one more sign-in the old way,
        with Google, Discord or an emailed code. Do that once to bring your
        filters, categories and bookmarks across. After that you sign in with
        Steam.
      </p>
      <Button
        nativeButton={false}
        render={<Link href={LEGACY_SIGN_IN_PATH} />}
        variant='outline'
      >
        Sign in the old way
      </Button>
    </div>
  );
}

export function SteamSignInAgain({ message }: { message?: string }) {
  const [pending, setPending] = useState(false);

  return (
    <Card>
      <CardHeader className='text-center'>
        <CardTitle className='text-xl'>Sign in through Steam again</CardTitle>
        <CardDescription>
          {message ??
            "Your Steam sign-in has expired. It only lasts 15 minutes."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button
          className='w-full'
          disabled={pending}
          onClick={() => {
            setPending(true);
            void authClient.signIn
              .steam({ callbackURL: "/", errorCallbackURL: "/auth/welcome" })
              .then(({ error }) => {
                if (error) setPending(false);
              });
          }}
        >
          {pending && <Loader2Icon className='animate-spin' aria-hidden />}
          Sign in through Steam
        </Button>
      </CardContent>
    </Card>
  );
}
