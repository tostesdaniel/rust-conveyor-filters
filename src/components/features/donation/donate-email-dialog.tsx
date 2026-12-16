"use client";

import { useState } from "react";
import { ExternalLinkIcon } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { VerifyEmailForm } from "@/components/auth/verify-email-form";

interface DonateEmailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  href: string;
  platform: string;
}

export function DonateEmailDialog({
  open,
  onOpenChange,
  href,
  platform,
}: DonateEmailDialogProps) {
  const [verified, setVerified] = useState<string | null>(null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Which email will you pay with?</DialogTitle>
          <DialogDescription>
            We use it to give you the Donator badge.
          </DialogDescription>
        </DialogHeader>
        {verified ? (
          <div className='flex flex-col gap-4'>
            <p className='text-sm'>
              <span className='font-medium'>{verified}</span> is verified. Pay
              with it on {platform} and the badge is yours.
            </p>
            <a
              href={href}
              target='_blank'
              rel='noopener noreferrer'
              className={buttonVariants()}
              onClick={() => onOpenChange(false)}
            >
              Continue to {platform}
              <ExternalLinkIcon aria-hidden />
            </a>
          </div>
        ) : (
          <VerifyEmailForm onVerified={setVerified} />
        )}
      </DialogContent>
    </Dialog>
  );
}
