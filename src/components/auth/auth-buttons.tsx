"use client";

import type { ComponentProps } from "react";
import { useRouter } from "next/navigation";
import { SIGN_IN_PATH } from "@/auth/gate";

type AuthButtonProps = ComponentProps<"button"> & {
  /** Where to land after signing in, when the visitor had no destination. */
  redirectUrl?: string;
};

function signInHref(redirectUrl?: string) {
  return redirectUrl
    ? `${SIGN_IN_PATH}?redirect_url=${encodeURIComponent(redirectUrl)}`
    : SIGN_IN_PATH;
}

function AuthButton({ redirectUrl, onClick, ...props }: AuthButtonProps) {
  const router = useRouter();
  return (
    <button
      type='button'
      {...props}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) router.push(signInHref(redirectUrl));
      }}
    />
  );
}

export function SignInButton({
  children = "Sign in",
  ...props
}: AuthButtonProps) {
  return <AuthButton {...props}>{children}</AuthButton>;
}

export function SignUpButton({
  children = "Sign up",
  ...props
}: AuthButtonProps) {
  return <AuthButton {...props}>{children}</AuthButton>;
}
