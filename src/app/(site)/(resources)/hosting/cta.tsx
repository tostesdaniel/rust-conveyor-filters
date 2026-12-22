import type { VariantProps } from "class-variance-authority";

import { pineConfig, type PinePlacement } from "@/config/pine";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

export function PineCta({
  children,
  className,
  variant,
  placement = "hosting-page",
}: {
  children: React.ReactNode;
  className?: string;
  variant?: VariantProps<typeof buttonVariants>["variant"];
  placement?: PinePlacement;
}) {
  return (
    <a
      href={pineConfig.rustOrderUrl}
      target='_blank'
      rel='sponsored noopener'
      data-rybbit-event='pine_outbound_clicked'
      data-rybbit-prop-placement={placement}
      className={cn(buttonVariants({ variant }), className)}
    >
      {children}
    </a>
  );
}
