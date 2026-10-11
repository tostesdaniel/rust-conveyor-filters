"use client";

import { useState, type ComponentProps } from "react";
import { trackEvent } from "@/utils/rybbit";
import { type VariantProps } from "class-variance-authority";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { useCurrentUser } from "@/components/auth/session";
import { DonateAlert } from "@/components/features/donation/donate-alert";

interface DonateButtonProps
  extends ComponentProps<"a">,
    VariantProps<typeof buttonVariants> {
  icon?: React.ReactNode;
  children: React.ReactNode;
  href: string;
  platform: "kofi" | "buyMeACoffee" | "patreon";
}

const platformNames = {
  kofi: "Ko-fi",
  buyMeACoffee: "Buy Me A Coffee",
  patreon: "Patreon",
} as const;

export function DonateButton({
  icon,
  href,
  children,
  platform,
  className,
  variant,
  size,
  ...props
}: DonateButtonProps) {
  const { user } = useCurrentUser();
  const [showAlert, setShowAlert] = useState(false);

  const handleClick = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    trackEvent("donate_button_clicked", { platform });
    if (!user) {
      const REDIRECT_DELAY = 3000;
      const toastId = toast.info("You must be signed in to donate", {
        description: "Redirecting in 3s...",
        duration: REDIRECT_DELAY,
        richColors: true,
      });

      let secondsLeft = 3;
      const interval = setInterval(() => {
        secondsLeft -= 1;
        toast.info("You must be signed in to donate", {
          id: toastId,
          description: `Redirecting in ${secondsLeft}s...`,
          duration: 1000,
          richColors: true,
        });
      }, 1000);

      setTimeout(async () => {
        clearInterval(interval);
        window.location.href = "/auth/sign-in";
      }, REDIRECT_DELAY);
      return;
    }

    setShowAlert(true);
  };

  const handleDonate = () => {
    window.open(href, "_blank", "noopener,noreferrer");
  };

  const getUserEmailString = () => {
    return user?.email ?? "the same email you used to sign up";
  };

  return (
    <>
      <a
        href={href}
        onClick={handleClick}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      >
        {icon && <span className='[&_svg]:size-5'>{icon}</span>}
        {children}
      </a>

      <DonateAlert
        isOpen={showAlert}
        onOpenChange={setShowAlert}
        email={getUserEmailString()}
        platform={platformNames[platform]}
        onConfirm={handleDonate}
      />
    </>
  );
}
