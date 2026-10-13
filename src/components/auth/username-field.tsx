"use client";

import { useEffect, useState } from "react";
import { authClient } from "@/auth/client";
import {
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
  usernameProblem,
  type UsernameProblem,
} from "@/auth/username";
import { useQuery } from "@tanstack/react-query";
import { CheckIcon, Loader2Icon } from "lucide-react";

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";

const CHECK_DELAY_MS = 300;

const PROBLEM_MESSAGES: Record<UsernameProblem | "taken", string> = {
  too_short: `Use at least ${USERNAME_MIN_LENGTH} characters.`,
  too_long: `Use at most ${USERNAME_MAX_LENGTH} characters.`,
  characters: "Use only lowercase letters, numbers, - and _.",
  all_digits: "A Username can't be only numbers.",
  reserved: "This Username is reserved.",
  taken: "This Username is taken.",
};

/** Messages for the username plugin's error codes, so a refused submit reads like the live check. */
export const USERNAME_ERROR_MESSAGES: Record<string, string> = {
  USERNAME_TOO_SHORT: PROBLEM_MESSAGES.too_short,
  USERNAME_TOO_LONG: PROBLEM_MESSAGES.too_long,
  INVALID_USERNAME: "This Username breaks the rules or is reserved.",
  USERNAME_IS_ALREADY_TAKEN: PROBLEM_MESSAGES.taken,
};

export type UsernameStatus =
  | { kind: "problem"; message: string }
  | { kind: "checking" }
  | { kind: "available" }
  | { kind: "current" };

/** Pass `current` where the user already has a Username, so keeping it doesn't read as taken. */
export function useUsernameStatus(
  username: string,
  current?: string | null,
): UsernameStatus {
  const [checked, setChecked] = useState(username);
  useEffect(() => {
    const timer = setTimeout(() => setChecked(username), CHECK_DELAY_MS);
    return () => clearTimeout(timer);
  }, [username]);

  const problem = usernameProblem(username);
  const isCurrent = !!current && username === current;
  const availability = useQuery({
    queryKey: ["username-available", checked],
    queryFn: async () => {
      const { data, error } = await authClient.isUsernameAvailable({
        username: checked,
      });
      if (error) throw error;
      return data.available;
    },
    enabled: problem === null && !isCurrent && checked === username,
    staleTime: 30_000,
  });

  if (isCurrent) return { kind: "current" };
  if (problem) return { kind: "problem", message: PROBLEM_MESSAGES[problem] };
  if (checked !== username || availability.isPending) {
    return { kind: "checking" };
  }
  if (availability.isError) {
    return { kind: "problem", message: "Couldn't check this Username." };
  }
  return availability.data
    ? { kind: "available" }
    : { kind: "problem", message: PROBLEM_MESSAGES.taken };
}

interface UsernameFieldProps {
  value: string;
  onValueChange: (value: string) => void;
  status: UsernameStatus;
  /** A refusal from the last submit, shown until the value changes. */
  submitError?: string | null;
  disabled?: boolean;
}

export function UsernameField({
  value,
  onValueChange,
  status,
  submitError,
  disabled,
}: UsernameFieldProps) {
  const error =
    submitError ?? (status.kind === "problem" ? status.message : null);

  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor='username'>Username</FieldLabel>
      <div className='relative'>
        <Input
          id='username'
          name='username'
          value={value}
          onChange={(event) => onValueChange(event.target.value.toLowerCase())}
          autoComplete='off'
          autoCapitalize='none'
          spellCheck={false}
          maxLength={USERNAME_MAX_LENGTH + 1}
          aria-invalid={error ? true : undefined}
          aria-describedby='username-status'
          disabled={disabled}
          className='pr-9'
        />
        <span className='pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted-foreground'>
          {status.kind === "checking" && (
            <Loader2Icon className='size-4 animate-spin' aria-hidden />
          )}
          {status.kind === "available" && !submitError && (
            <CheckIcon className='size-4 text-green-600' aria-hidden />
          )}
        </span>
      </div>
      <div id='username-status' aria-live='polite'>
        {error ? (
          <FieldError>{error}</FieldError>
        ) : (
          <FieldDescription>
            {status.kind === "available"
              ? "This Username is available."
              : status.kind === "current"
                ? `Your profile is at /users/${value}.`
                : `Your profile will be at /users/${value}.`}
          </FieldDescription>
        )}
      </div>
    </Field>
  );
}
