"use client";

import { useState, type ComponentProps } from "react";
import { trackEvent } from "@/utils/rybbit";
import { type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { useCurrentUser } from "@/components/auth/session";
import { DonateAlert } from "@/components/features/donation/donate-alert";
import { DonateEmailDialog } from "@/components/features/donation/donate-email-dialog";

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
  const [dialog, setDialog] = useState<"reminder" | "email" | null>(null);
  const matchedByEmail = platform !== "patreon";

  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    trackEvent("donate_button_clicked", { platform });
    if (!user || !matchedByEmail) return;
    event.preventDefault();
    setDialog(user.email ? "reminder" : "email");
  };

  const setOpen = (kind: "reminder" | "email") => (open: boolean) =>
    setDialog(open ? kind : null);

  return (
    <>
      <a
        href={href}
        target='_blank'
        rel='noopener noreferrer'
        onClick={handleClick}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      >
        {icon && <span className='[&_svg]:size-5'>{icon}</span>}
        {children}
      </a>

      {user?.email && (
        <DonateAlert
          isOpen={dialog === "reminder"}
          onOpenChange={setOpen("reminder")}
          email={user.email}
          platform={platformNames[platform]}
          onConfirm={() => window.open(href, "_blank", "noopener,noreferrer")}
        />
      )}
      <DonateEmailDialog
        open={dialog === "email"}
        onOpenChange={setOpen("email")}
        href={href}
        platform={platformNames[platform]}
      />
    </>
  );
}
