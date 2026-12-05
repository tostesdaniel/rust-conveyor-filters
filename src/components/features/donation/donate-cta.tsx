"use client";

import Link from "next/link";
import { Heart } from "lucide-react";

import { useIsAdFree } from "@/hooks/use-is-ad-free";
import { buttonVariants } from "@/components/ui/button";

export function DonateCTA() {
  const isAdFree = useIsAdFree();
  if (isAdFree) return null;

  return (
    <div className='ad-free-hidden flex items-center gap-x-2 rounded-lg border bg-card p-4'>
      <div className='flex-1'>
        <p className='font-semibold'>Support the Project</p>
        <p className='mt-1 text-sm text-muted-foreground'>
          Go ad-free for $3/mo and help keep the site running. No features
          locked - just a cleaner experience.
        </p>
      </div>
      <Link href='/donate' className={buttonVariants({ variant: "outline" })}>
        <Heart />
        Subscribe
      </Link>
    </div>
  );
}
