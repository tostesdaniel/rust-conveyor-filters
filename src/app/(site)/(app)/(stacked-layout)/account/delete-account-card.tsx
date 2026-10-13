"use client";

import { useState } from "react";
import Link from "next/link";
import { deleteAccountErrorMessage } from "@/auth/account/deletion";
import { authClient } from "@/auth/client";
import { ACCOUNT_SETTINGS_PATH } from "@/auth/gate";
import { api } from "@/trpc/react";
import { SiSteam } from "@icons-pack/react-simple-icons";
import { useMutation } from "@tanstack/react-query";
import { Loader2Icon } from "lucide-react";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

interface DeleteAccountCardProps {
  username: string;
  /** Signed in less than a day ago. */
  freshSession: boolean;
}

export function DeleteAccountCard({
  username,
  freshSession,
}: DeleteAccountCardProps) {
  const [open, setOpen] = useState(false);

  return (
    <Card className='border-destructive/40'>
      <CardHeader>
        <CardTitle>Delete account</CardTitle>
        <CardDescription>
          Deletes your account with your filters, categories, bookmarks and
          shares. This can&apos;t be undone.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <AlertDialog open={open} onOpenChange={setOpen}>
          <AlertDialogTrigger render={<Button variant='destructive' />}>
            Delete account
          </AlertDialogTrigger>
          <AlertDialogContent>
            {open && (
              <DeleteAccountDialog
                username={username}
                freshSession={freshSession}
              />
            )}
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}

function DeleteAccountDialog({
  username,
  freshSession,
}: DeleteAccountCardProps) {
  const summary = api.account.deletionSummary.useQuery();
  const [needsSignIn, setNeedsSignIn] = useState(!freshSession);

  if (summary.isPending) {
    return (
      <>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete your account?</AlertDialogTitle>
          <AlertDialogDescription>
            Checking what will be deleted...
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel variant='ghost'>Cancel</AlertDialogCancel>
        </AlertDialogFooter>
      </>
    );
  }

  if (summary.isError) {
    return (
      <Notice
        title='Delete your account?'
        text="Couldn't check what will be deleted. Try again."
      />
    );
  }

  if (summary.data.subscriptionActive) {
    return (
      <Notice
        title='Cancel your subscription first'
        text={deleteAccountErrorMessage("SUBSCRIPTION_ACTIVE")}
        action={
          <Button nativeButton={false} render={<Link href='/donate' />}>
            Manage subscription
          </Button>
        }
      />
    );
  }

  if (needsSignIn) {
    return (
      <Notice
        title='Sign in again'
        text='To delete your account, sign in with Steam again first. You will come back here.'
        action={<SignInAgainButton />}
      />
    );
  }

  return (
    <ConfirmDeletion
      username={username}
      filters={summary.data.filters}
      publicFilters={summary.data.publicFilters}
      onSessionExpired={() => setNeedsSignIn(true)}
    />
  );
}

function Notice({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action?: React.ReactNode;
}) {
  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>{text}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel variant='ghost'>Close</AlertDialogCancel>
        {action}
      </AlertDialogFooter>
    </>
  );
}

function SignInAgainButton() {
  const [pending, setPending] = useState(false);
  return (
    <Button
      disabled={pending}
      onClick={() => {
        setPending(true);
        void authClient.signIn
          .steam({
            callbackURL: ACCOUNT_SETTINGS_PATH,
            errorCallbackURL: ACCOUNT_SETTINGS_PATH,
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
  );
}

interface AuthError {
  code?: string;
}

function ConfirmDeletion({
  username,
  filters,
  publicFilters,
  onSessionExpired,
}: {
  username: string;
  filters: number;
  publicFilters: number;
  onSessionExpired: () => void;
}) {
  const [typed, setTyped] = useState("");
  const remove = useMutation<unknown, AuthError>({
    mutationFn: async () => {
      const { error } = await authClient.deleteUser({});
      if (error) throw error;
    },
    onSuccess: () => window.location.assign("/"),
    onError: (error) => {
      if (error.code === "SESSION_EXPIRED") onSessionExpired();
    },
  });
  const confirmed =
    username !== "" && typed.trim().toLowerCase() === username.toLowerCase();

  return (
    <form
      className='contents'
      onSubmit={(event) => {
        event.preventDefault();
        if (confirmed) remove.mutate();
      }}
    >
      <AlertDialogHeader>
        <AlertDialogTitle>Delete your account?</AlertDialogTitle>
        <AlertDialogDescription>
          {filtersLine(filters, publicFilters)} Your categories, bookmarks,
          shares and feedback go too, and you will be signed out.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <Field data-invalid={remove.isError ? true : undefined}>
        <FieldLabel htmlFor='confirm-username'>
          Type your Username, {username}, to confirm
        </FieldLabel>
        <Input
          id='confirm-username'
          autoComplete='off'
          spellCheck={false}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          disabled={remove.isPending}
        />
        {remove.isError && (
          <FieldError>
            {deleteAccountErrorMessage(remove.error.code)}
          </FieldError>
        )}
      </Field>
      <AlertDialogFooter>
        <AlertDialogCancel variant='ghost'>Cancel</AlertDialogCancel>
        <Button
          type='submit'
          variant='destructive'
          disabled={!confirmed || remove.isPending}
        >
          {remove.isPending && (
            <Loader2Icon className='animate-spin' aria-hidden />
          )}
          Delete account
        </Button>
      </AlertDialogFooter>
    </form>
  );
}

function filtersLine(filters: number, publicFilters: number) {
  if (filters === 0) return "You have no filters.";
  if (filters === 1) {
    return publicFilters === 1
      ? "Your filter will be deleted, and it is public."
      : "Your filter will be deleted.";
  }
  return publicFilters === 0
    ? `Your ${filters} filters will be deleted.`
    : `Your ${filters} filters will be deleted, ${publicFilters} of them public.`;
}
