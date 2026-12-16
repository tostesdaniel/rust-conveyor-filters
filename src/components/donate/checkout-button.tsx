"use client";

import { useRef, useState } from "react";
import { api } from "@/trpc/react";
import { trackEvent } from "@/utils/rybbit";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { RefreshSessionUntilAdFree } from "@/components/features/donation/refresh-session-until-ad-free";

type CheckoutButtonProps = {
  interval: "monthly" | "yearly";
  className?: string;
  children: React.ReactNode;
  onBeforeCheckout?: () => void;
  disabled?: boolean;
};

export function CheckoutButton({
  interval,
  className,
  children,
  onBeforeCheckout,
  disabled,
}: CheckoutButtonProps) {
  const utils = api.useUtils();
  const [isOpening, setIsOpening] = useState(false);
  const [completed, setCompleted] = useState(false);
  const listenersBound = useRef(false);

  const createCheckout = api.billing.createCheckout.useMutation({
    onSuccess: async ({ token, url }) => {
      try {
        const { default: PayNowJS } = await import("@paynow-gg/paynow.js");

        if (!listenersBound.current) {
          PayNowJS.checkout.on("ready", () => setIsOpening(false));
          PayNowJS.checkout.on("completed", async () => {
            trackEvent("checkout_completed", { interval });
            toast.success("Thanks for supporting the site!");
            setCompleted(true);
            await utils.billing.getMySubscription.invalidate();
            PayNowJS.checkout.close();
          });
          PayNowJS.checkout.on("closed", async () => {
            setIsOpening(false);
            await utils.billing.getMySubscription.invalidate();
          });
          listenersBound.current = true;
        }

        PayNowJS.checkout.open({ token });
      } catch (error) {
        console.error("Failed to open PayNow overlay, falling back", error);
        window.location.href = url;
      }
    },
    onError: (error) => {
      toast.error(error.message || "Could not start checkout");
      setIsOpening(false);
    },
  });

  const handleClick = () => {
    onBeforeCheckout?.();
    trackEvent("checkout_started", { interval });
    setIsOpening(true);
    createCheckout.mutate({ interval });
  };

  const loading = isOpening || createCheckout.isPending;

  return (
    <>
      <Button
        type='button'
        className={className}
        onClick={handleClick}
        disabled={disabled || loading}
      >
        {loading ? <Loader2 className='mr-2 size-4 animate-spin' /> : null}
        {children}
      </Button>
      {completed && <RefreshSessionUntilAdFree />}
    </>
  );
}
