"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { AdminBadge } from "@/services/admin-users";
import { api } from "@/trpc/react";
import { toast } from "sonner";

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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

function useAdminMutationOptions(success: string) {
  const router = useRouter();
  return {
    onSuccess: () => {
      toast.success(success);
      router.refresh();
    },
    onError: (error: { message: string }) => toast.error(error.message),
  };
}

const BADGE_OPTIONS = [
  { value: "none", label: "No badge" },
  { value: "official", label: "Official" },
  { value: "content_creator", label: "Content creator" },
] as const;

const SWITCHES = [
  { flag: "isAdFree", label: "Ad-free" },
  { flag: "isLegacyDonator", label: "Legacy donator" },
  { flag: "isDonator", label: "Donator" },
] as const;

type SwitchFlag = (typeof SWITCHES)[number]["flag"];

export function FlagsForm({
  userId,
  verifiedType,
  flags,
}: {
  userId: string;
  verifiedType: string | null;
  flags: Record<SwitchFlag, boolean>;
}) {
  const setFlags = api.admin.setFlags.useMutation(
    useAdminMutationOptions("Flags saved"),
  );
  const badge = verifiedType ?? "none";

  return (
    <div className='flex flex-col gap-4'>
      <div className='flex items-center justify-between gap-4'>
        <Label htmlFor='verified-type'>Badge</Label>
        <Select
          value={badge}
          disabled={setFlags.isPending}
          onValueChange={(value) =>
            setFlags.mutate({
              userId,
              verifiedType: value === "none" ? null : (value as AdminBadge),
            })
          }
        >
          <SelectTrigger id='verified-type' className='w-48'>
            <SelectValue>
              {BADGE_OPTIONS.find((option) => option.value === badge)?.label ??
                badge}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {BADGE_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {SWITCHES.map(({ flag, label }) => (
        <div key={flag} className='flex items-center justify-between gap-4'>
          <span className='text-sm font-medium'>{label}</span>
          <Switch
            aria-label={label}
            checked={flags[flag]}
            disabled={setFlags.isPending}
            onCheckedChange={(checked) =>
              setFlags.mutate({ userId, [flag]: checked })
            }
          />
        </div>
      ))}
    </div>
  );
}

export function BanControls({
  userId,
  banned,
}: {
  userId: string;
  banned: boolean;
}) {
  const [reason, setReason] = useState("");
  const [expires, setExpires] = useState("");
  const ban = api.admin.banUser.useMutation(
    useAdminMutationOptions("User banned"),
  );
  const unban = api.admin.unbanUser.useMutation(
    useAdminMutationOptions("User unbanned"),
  );

  if (banned) {
    return (
      <Button
        variant='outline'
        disabled={unban.isPending}
        onClick={() => unban.mutate({ userId })}
      >
        Unban
      </Button>
    );
  }

  return (
    <form
      className='flex flex-col gap-3'
      onSubmit={(event) => {
        event.preventDefault();
        ban.mutate({
          userId,
          reason,
          expiresAt: expires ? new Date(`${expires}T00:00:00Z`) : null,
        });
      }}
    >
      <div className='flex flex-col gap-1.5'>
        <Label htmlFor='ban-reason'>Reason</Label>
        <Input
          id='ban-reason'
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          required
          maxLength={500}
        />
      </div>
      <div className='flex flex-col gap-1.5'>
        <Label htmlFor='ban-expires'>
          Expires (UTC, leave empty for never)
        </Label>
        <Input
          id='ban-expires'
          type='date'
          value={expires}
          onChange={(event) => setExpires(event.target.value)}
        />
      </div>
      <Button
        type='submit'
        variant='destructive'
        disabled={ban.isPending || !reason.trim()}
        className='self-start'
      >
        Ban
      </Button>
    </form>
  );
}

export function RevokeSessionsButton({
  userId,
  disabled,
}: {
  userId: string;
  disabled: boolean;
}) {
  const revoke = api.admin.revokeSessions.useMutation(
    useAdminMutationOptions("Sessions revoked"),
  );

  return (
    <Button
      variant='outline'
      disabled={disabled || revoke.isPending}
      onClick={() => revoke.mutate({ userId })}
    >
      Revoke all sessions
    </Button>
  );
}

export function LinkSteamForm({ userId }: { userId: string }) {
  const [steamId, setSteamId] = useState("");
  const link = api.admin.linkSteam.useMutation(
    useAdminMutationOptions("Steam account linked"),
  );

  return (
    <form
      className='flex items-end gap-2'
      onSubmit={(event) => {
        event.preventDefault();
        link.mutate({ userId, steamId });
      }}
    >
      <div className='flex flex-1 flex-col gap-1.5'>
        <Label htmlFor='steam-id'>Link Steam account by SteamID64</Label>
        <Input
          id='steam-id'
          value={steamId}
          onChange={(event) => setSteamId(event.target.value)}
          inputMode='numeric'
          pattern='\d{17}'
          placeholder='76561198000000000'
          required
        />
      </div>
      <Button type='submit' disabled={link.isPending}>
        Link
      </Button>
    </form>
  );
}

export function DeleteUserButton({
  userId,
  username,
}: {
  userId: string;
  username: string;
}) {
  const router = useRouter();
  const remove = api.admin.deleteUser.useMutation({
    onSuccess: () => {
      toast.success("User deleted");
      router.push("/admin");
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button variant='destructive' />}>
        Delete user
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete @{username}?</AlertDialogTitle>
          <AlertDialogDescription>
            Deletes the user with their filters, categories, bookmarks and
            shares. This can&apos;t be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel variant='ghost'>Cancel</AlertDialogCancel>
          <Button
            variant='destructive'
            disabled={remove.isPending}
            onClick={() => remove.mutate({ userId })}
          >
            Delete user
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
