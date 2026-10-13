"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { authClient } from "@/auth/client";
import { ACCOUNT_SETTINGS_PATH } from "@/auth/gate";
import { LogOutIcon, SettingsIcon, UserRoundIcon } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCurrentUser, type CurrentUser } from "@/components/auth/session";

export function UserMenu() {
  const { user } = useCurrentUser();
  const router = useRouter();
  const pathname = usePathname();
  const [signingOut, setSigningOut] = useState(false);

  if (!user) return null;

  const signOut = () => {
    setSigningOut(true);
    void authClient.signOut().then(({ error }) => {
      setSigningOut(false);
      if (error) return;
      if (pathname.startsWith("/my-filters")) router.push("/");
      router.refresh();
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label='Open user menu'
        className='rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring'
      >
        <UserAvatar user={user} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='min-w-56'>
        <DropdownMenuGroup>
          <DropdownMenuLabel className='flex items-center gap-2 py-2'>
            <UserAvatar user={user} />
            <span className='flex min-w-0 flex-col'>
              <span className='truncate font-medium text-foreground'>
                {user.displayName}
              </span>
              {user.username && (
                <span className='truncate text-xs text-muted-foreground'>
                  @{user.username}
                </span>
              )}
            </span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          {user.username && (
            <DropdownMenuItem
              render={<Link href={`/users/${user.username}`} />}
            >
              <UserRoundIcon />
              My profile
            </DropdownMenuItem>
          )}
          <DropdownMenuItem render={<Link href={ACCOUNT_SETTINGS_PATH} />}>
            <SettingsIcon />
            Account settings
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={signingOut} onClick={signOut}>
          <LogOutIcon />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function UserAvatar({ user }: { user: CurrentUser }) {
  return (
    <Avatar>
      {user.avatarUrl && <AvatarImage src={user.avatarUrl} alt='' />}
      <AvatarFallback>
        {user.displayName.slice(0, 1).toUpperCase()}
      </AvatarFallback>
    </Avatar>
  );
}
