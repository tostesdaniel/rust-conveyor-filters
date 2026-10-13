"use client";

import { useState } from "react";
import { authClient } from "@/auth/client";
import { verifyEmailErrorMessage } from "@/auth/email/messages";
import { useMutation } from "@tanstack/react-query";
import { Loader2Icon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useRefreshSession } from "@/components/auth/session";

interface AuthError {
  code?: string;
  message?: string;
}

interface VerifyEmailFormProps {
  onVerified: (email: string) => void;
}

/** Adds an email to the signed-in account: sends a 6-digit code, then confirms it. */
export function VerifyEmailForm({ onVerified }: VerifyEmailFormProps) {
  const refreshSession = useRefreshSession();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);

  const sendCode = useMutation<string, AuthError, string>({
    mutationFn: async (address) => {
      const { error } = await authClient.emailOtp.requestEmailChange({
        newEmail: address,
      });
      if (error) throw error;
      return address;
    },
    onSuccess: (address) => {
      setSentTo(address);
      setCode("");
    },
  });
  const confirm = useMutation<
    string,
    AuthError,
    { newEmail: string; otp: string }
  >({
    mutationFn: async (input) => {
      const { error } = await authClient.emailOtp.changeEmail(input);
      if (error) throw error;
      await refreshSession();
      return input.newEmail;
    },
    onSuccess: onVerified,
  });

  if (!sentTo) {
    return (
      <form
        className='flex flex-col gap-4'
        onSubmit={(event) => {
          event.preventDefault();
          sendCode.mutate(email.trim().toLowerCase());
        }}
      >
        <Field data-invalid={sendCode.isError || undefined}>
          <FieldLabel htmlFor='verify-email-address'>Email</FieldLabel>
          <Input
            id='verify-email-address'
            type='email'
            autoComplete='email'
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={sendCode.isPending}
          />
          <FieldError>
            {sendCode.error && verifyEmailErrorMessage(sendCode.error)}
          </FieldError>
        </Field>
        <Button type='submit' disabled={sendCode.isPending}>
          {sendCode.isPending && (
            <Loader2Icon className='animate-spin' aria-hidden />
          )}
          Email me a code
        </Button>
      </form>
    );
  }

  const busy = confirm.isPending || confirm.isSuccess;

  return (
    <form
      className='flex flex-col gap-4'
      onSubmit={(event) => {
        event.preventDefault();
        confirm.mutate({ newEmail: sentTo, otp: code.trim() });
      }}
    >
      <Field data-invalid={confirm.isError || undefined}>
        <FieldLabel htmlFor='verify-email-code'>Code</FieldLabel>
        <Input
          id='verify-email-code'
          inputMode='numeric'
          autoComplete='one-time-code'
          pattern='\d{6}'
          maxLength={6}
          required
          value={code}
          onChange={(event) => setCode(event.target.value)}
          disabled={busy}
        />
        <FieldDescription>
          We sent a 6-digit code to {sentTo}. It works for 10 minutes.
        </FieldDescription>
        <FieldError>
          {confirm.error && verifyEmailErrorMessage(confirm.error)}
        </FieldError>
      </Field>
      <Button type='submit' disabled={busy}>
        {busy && <Loader2Icon className='animate-spin' aria-hidden />}
        Confirm
      </Button>
      <Button
        type='button'
        variant='ghost'
        disabled={busy}
        onClick={() => {
          setSentTo(null);
          sendCode.reset();
          confirm.reset();
        }}
      >
        Use a different email
      </Button>
    </form>
  );
}
