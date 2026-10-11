"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { useCurrentUser } from "@/components/auth/session";

export function SignInToast() {
  const { isLoaded, isSignedIn } = useCurrentUser();
  const router = useRouter();
  const hasShownToast = useRef(false);

  useEffect(() => {
    const shouldShowToast = () => {
      return isLoaded && !isSignedIn && !hasShownToast.current;
    };

    if (!shouldShowToast()) {
      return;
    }

    hasShownToast.current = true;
    const timeoutId = setTimeout(() => {
      toast.warning("Hey there! 👋 You're not signed in.", {
        description: "Please sign in to share your feedback.",
        action: {
          label: "Sign in",
          onClick: () => router.push("/auth/sign-in"),
        },
        position: "top-center",
      });
    });

    return () => clearTimeout(timeoutId);
  }, [isLoaded, isSignedIn, router]);

  return null;
}
