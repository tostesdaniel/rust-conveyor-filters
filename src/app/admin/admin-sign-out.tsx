"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/auth/client";

import { Button } from "@/components/ui/button";

export function AdminSignOut() {
  const router = useRouter();

  return (
    <Button
      variant='outline'
      size='sm'
      onClick={async () => {
        await authClient.signOut();
        router.refresh();
      }}
    >
      Sign out
    </Button>
  );
}
