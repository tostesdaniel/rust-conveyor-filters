"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { discordLinkErrorMessage } from "@/auth/account/messages";
import { authClient } from "@/auth/client";
import { ACCOUNT_SETTINGS_PATH } from "@/auth/gate";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2Icon } from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LINKED_ACCOUNTS_QUERY_KEY } from "@/components/auth/session";
import {
  USERNAME_ERROR_MESSAGES,
  UsernameField,
  useUsernameStatus,
} from "@/components/auth/username-field";

import { VerifiedEmailCard } from "./verified-email-card";

interface AuthError {
  code?: string;
  message?: string;
}

interface AccountSettingsProps {
  username: string;
  steam: { name: string; image: string | null };
  discord: { name: string | null } | null;
  canLinkDiscord: boolean;
  /** Verified, non-placeholder email, or null. */
  email: string | null;
  /** Message for the error the Discord link flow redirected back with. */
  error: string | null;
}

export function AccountSettings({
  username,
  steam,
  discord,
  canLinkDiscord,
  email,
  error,
}: AccountSettingsProps) {
  return (
    <div className='flex flex-col gap-6'>
      {error && (
        <Alert variant='destructive'>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <UsernameCard current={username} />
      <LinkedAccountsCard
        steam={steam}
        discord={discord}
        canLinkDiscord={canLinkDiscord}
      />
      <VerifiedEmailCard email={email} />
      <SignOutCard />
    </div>
  );
}

function UsernameCard({ current }: { current: string }) {
  const router = useRouter();
  const [username, setUsername] = useState(current);
  const status = useUsernameStatus(username, current);
  const change = useMutation<string, AuthError, string>({
    mutationFn: async (chosen) => {
      const { error } = await authClient.updateUser({ username: chosen });
      if (error) throw error;
      return chosen;
    },
    onSuccess: (chosen) => {
      toast.success(`Your profile is now at /users/${chosen}.`, {
        action: {
          label: "Open",
          onClick: () => router.push(`/users/${chosen}`),
        },
      });
      router.refresh();
    },
  });

  const submitError =
    change.isError && change.variables === username
      ? (USERNAME_ERROR_MESSAGES[change.error.code ?? ""] ??
        "Something went wrong. Try again.")
      : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Username</CardTitle>
        <CardDescription>
          Your Username is in your profile URL. Changing it moves your profile,
          and the old URL stops working.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className='flex flex-col gap-4'
          onSubmit={(event) => {
            event.preventDefault();
            if (status.kind === "available") change.mutate(username);
          }}
        >
          <UsernameField
            value={username}
            onValueChange={setUsername}
            status={status}
            submitError={submitError}
            disabled={change.isPending}
          />
          <div className='flex flex-wrap items-center gap-3'>
            <Button
              type='submit'
              disabled={status.kind !== "available" || change.isPending}
            >
              {change.isPending && (
                <Loader2Icon className='animate-spin' aria-hidden />
              )}
              Change Username
            </Button>
            <Button
              variant='link'
              nativeButton={false}
              render={<Link href={`/users/${current}`} />}
            >
              View my profile
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function LinkedAccountsCard({
  steam,
  discord,
  canLinkDiscord,
}: Pick<AccountSettingsProps, "steam" | "discord" | "canLinkDiscord">) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Linked accounts</CardTitle>
        <CardDescription>
          Your Display name and avatar come from Steam.
        </CardDescription>
      </CardHeader>
      <CardContent className='flex flex-col divide-y'>
        <LinkedAccountRow
          service='Steam'
          name={steam.name}
          image={steam.image}
          note='You sign in with Steam, so it stays linked.'
        />
        {discord ? (
          <LinkedAccountRow
            service='Discord'
            name={discord.name ?? "Linked"}
            note='Earns the supporter role and the Server Booster badge.'
            action={<UnlinkDiscordButton />}
          />
        ) : (
          <LinkedAccountRow
            service='Discord'
            name='Not linked'
            note='Link Discord to get the supporter role or the Server Booster badge.'
            action={canLinkDiscord ? <LinkDiscordButton /> : null}
          />
        )}
      </CardContent>
    </Card>
  );
}

function LinkedAccountRow({
  service,
  name,
  image,
  note,
  action,
}: {
  service: string;
  name: string;
  image?: string | null;
  note: string;
  action?: React.ReactNode;
}) {
  return (
    <div className='flex items-center gap-3 py-3 first:pt-0 last:pb-0'>
      {image !== undefined && (
        <Avatar>
          {image && <AvatarImage src={image} alt='' />}
          <AvatarFallback>{name.slice(0, 1).toUpperCase()}</AvatarFallback>
        </Avatar>
      )}
      <div className='flex min-w-0 flex-1 flex-col'>
        <span className='text-xs text-muted-foreground'>{service}</span>
        <span className='truncate font-medium'>{name}</span>
        <span className='text-xs text-muted-foreground'>{note}</span>
      </div>
      {action}
    </div>
  );
}

function LinkDiscordButton() {
  const [pending, setPending] = useState(false);
  return (
    <Button
      variant='outline'
      disabled={pending}
      onClick={() => {
        setPending(true);
        void authClient
          .linkSocial({
            provider: "discord",
            callbackURL: ACCOUNT_SETTINGS_PATH,
            errorCallbackURL: ACCOUNT_SETTINGS_PATH,
          })
          .then(({ error }) => {
            if (!error) return;
            setPending(false);
            toast.error(discordLinkErrorMessage(error.code ?? ""));
          });
      }}
    >
      {pending && <Loader2Icon className='animate-spin' aria-hidden />}
      Link
    </Button>
  );
}

function UnlinkDiscordButton() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const unlink = useMutation<unknown, AuthError>({
    mutationFn: async () => {
      const { error } = await authClient.unlinkDiscord();
      if (error) throw error;
    },
    onSuccess: () => {
      setOpen(false);
      toast.success("Discord unlinked.");
      router.refresh();
    },
    onError: (error) => toast.error(discordLinkErrorMessage(error.code ?? "")),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: LINKED_ACCOUNTS_QUERY_KEY }),
  });

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger render={<Button variant='outline' />}>
        Unlink
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Unlink Discord?</AlertDialogTitle>
          <AlertDialogDescription>
            The supporter role and the Server Booster badge need a linked
            Discord account. You can link it again at any time.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel variant='ghost'>Cancel</AlertDialogCancel>
          <Button
            variant='destructive'
            disabled={unlink.isPending}
            onClick={() => unlink.mutate()}
          >
            {unlink.isPending && (
              <Loader2Icon className='animate-spin' aria-hidden />
            )}
            Unlink
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function SignOutCard() {
  const [pending, setPending] = useState(false);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Sign out</CardTitle>
        <CardDescription>Sign out of this browser.</CardDescription>
      </CardHeader>
      <CardContent>
        <Button
          variant='outline'
          disabled={pending}
          onClick={() => {
            setPending(true);
            void authClient.signOut().then(({ error }) => {
              if (error) setPending(false);
              else window.location.assign("/");
            });
          }}
        >
          {pending && <Loader2Icon className='animate-spin' aria-hidden />}
          Sign out
        </Button>
      </CardContent>
    </Card>
  );
}
