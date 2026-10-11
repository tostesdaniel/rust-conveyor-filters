"use client";

import { useState } from "react";
import { authClient } from "@/auth/client";
import { LEGACY_SIGN_IN_PATH, STEAM_GATE_PATH } from "@/auth/gate";
import { legacySignInErrorMessage } from "@/auth/legacy/messages";
import { useMutation } from "@tanstack/react-query";
import { Loader2Icon } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldSeparator,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";

interface AuthError {
  code?: string;
  message?: string;
}

interface LegacySignInProps {
  heldSteamName: string | null;
  providers: { discord: boolean; google: boolean };
  error: string | null;
}

export function LegacySignIn({
  heldSteamName,
  providers,
  error,
}: LegacySignInProps) {
  return (
    <Card>
      <CardHeader className='text-center'>
        <CardTitle className='text-xl'>Sign in the old way</CardTitle>
        <CardDescription>
          {heldSteamName
            ? `Sign in to your account once more. Your Steam account ${heldSteamName} is linked to it straight after.`
            : "For accounts made before Steam sign-in. After this sign-in you link Steam, and from then on you sign in with Steam."}
        </CardDescription>
      </CardHeader>
      <CardContent className='flex flex-col gap-6'>
        {error && (
          <Alert variant='destructive'>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {(providers.discord || providers.google) && (
          <>
            <div className='flex flex-col gap-2'>
              {providers.discord && (
                <SocialButton provider='discord'>
                  Continue with Discord
                </SocialButton>
              )}
              {providers.google && (
                <SocialButton provider='google'>
                  Continue with Google
                </SocialButton>
              )}
            </div>
            <FieldSeparator>or get a code by email</FieldSeparator>
          </>
        )}
        <EmailCodeForm />
      </CardContent>
    </Card>
  );
}

function SocialButton({
  provider,
  children,
}: {
  provider: "discord" | "google";
  children: React.ReactNode;
}) {
  const [pending, setPending] = useState(false);

  return (
    <Button
      variant='outline'
      disabled={pending}
      onClick={() => {
        setPending(true);
        void authClient.signIn
          .social({
            provider,
            callbackURL: STEAM_GATE_PATH,
            errorCallbackURL: LEGACY_SIGN_IN_PATH,
          })
          .then(({ error }) => {
            if (error) setPending(false);
          });
      }}
    >
      {pending && <Loader2Icon className='animate-spin' aria-hidden />}
      {children}
    </Button>
  );
}

function EmailCodeForm() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);

  const sendCode = useMutation<string, AuthError, string>({
    mutationFn: async (address) => {
      const { error } = await authClient.emailOtp.sendVerificationOtp({
        email: address,
        type: "sign-in",
      });
      if (error) throw error;
      return address;
    },
    onSuccess: (address) => {
      setSentTo(address);
      setCode("");
    },
  });
  const signIn = useMutation<
    unknown,
    AuthError,
    { email: string; otp: string }
  >({
    mutationFn: async (input) => {
      const { data, error } = await authClient.signIn.emailOtp(input);
      if (error) throw error;
      return data;
    },
    onSuccess: () => window.location.assign(STEAM_GATE_PATH),
  });

  const errorText = (error: AuthError | null) =>
    error ? legacySignInErrorMessage(error.code ?? "") : null;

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
          <FieldLabel htmlFor='legacy-email'>Account email</FieldLabel>
          <Input
            id='legacy-email'
            type='email'
            autoComplete='email'
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={sendCode.isPending}
          />
          <FieldError>{errorText(sendCode.error)}</FieldError>
        </Field>
        <Button type='submit' variant='outline' disabled={sendCode.isPending}>
          {sendCode.isPending && (
            <Loader2Icon className='animate-spin' aria-hidden />
          )}
          Email me a code
        </Button>
      </form>
    );
  }

  const busy = signIn.isPending || signIn.isSuccess;

  return (
    <form
      className='flex flex-col gap-4'
      onSubmit={(event) => {
        event.preventDefault();
        signIn.mutate({ email: sentTo, otp: code.trim() });
      }}
    >
      <Field data-invalid={signIn.isError || undefined}>
        <FieldLabel htmlFor='legacy-code'>Code</FieldLabel>
        <Input
          id='legacy-code'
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
          If {sentTo} belongs to an account, a 6-digit code is on its way. It
          works for 10 minutes.
        </FieldDescription>
        <FieldError>{errorText(signIn.error)}</FieldError>
      </Field>
      <Button type='submit' disabled={busy}>
        {busy && <Loader2Icon className='animate-spin' aria-hidden />}
        Sign in
      </Button>
      <Button
        type='button'
        variant='ghost'
        disabled={busy}
        onClick={() => {
          setSentTo(null);
          signIn.reset();
        }}
      >
        Use a different email
      </Button>
    </form>
  );
}
