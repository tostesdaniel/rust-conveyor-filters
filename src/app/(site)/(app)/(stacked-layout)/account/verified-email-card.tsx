"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { VerifyEmailForm } from "@/components/auth/verify-email-form";

export function VerifiedEmailCard({ email }: { email: string | null }) {
  const router = useRouter();
  const [changing, setChanging] = useState(false);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Email</CardTitle>
        <CardDescription>
          Ko-fi and Buy Me a Coffee donations paid with this email earn the
          Donator badge. We only use it to send you codes.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {email && !changing ? (
          <div className='flex items-center gap-3'>
            <div className='flex min-w-0 flex-1 flex-col'>
              <span className='truncate font-medium'>{email}</span>
              <span className='text-xs text-muted-foreground'>Verified</span>
            </div>
            <Button variant='outline' onClick={() => setChanging(true)}>
              Change
            </Button>
          </div>
        ) : (
          <div className='flex flex-col gap-3'>
            <VerifyEmailForm
              onVerified={(verified) => {
                setChanging(false);
                toast.success(`${verified} is verified.`);
                router.refresh();
              }}
            />
            {changing && (
              <Button variant='ghost' onClick={() => setChanging(false)}>
                Keep {email}
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
