"use client";

import { AlertCircle } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { useCurrentUser } from "@/components/auth/session";

export function DonateEmailReminder() {
  const email = useCurrentUser().user?.email;

  if (!email) return null;

  return (
    <Alert>
      <AlertCircle className='size-4' />
      <AlertDescription>
        <p>
          Please use{" "}
          <span className='rounded-md bg-muted px-1.5 py-0.5 font-mono font-medium'>
            {email}
          </span>{" "}
          when making your donation to receive your badge automatically.
        </p>
      </AlertDescription>
    </Alert>
  );
}
