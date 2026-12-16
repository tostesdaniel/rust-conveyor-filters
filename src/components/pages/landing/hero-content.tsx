import Link from "next/link";
import type { ItemIconRow } from "@/data/items";
import { ArrowRight } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { SignUpButton } from "@/components/auth/auth-buttons";
import { SignedIn, SignedOut } from "@/components/auth/session";
import { DonateCTA } from "@/components/features/donation/donate-cta";
import { ItemIcon } from "@/components/shared/item-icon";
import { Typography } from "@/components/shared/typography";

export function HeroContent({ furnace }: { furnace?: ItemIconRow }) {
  return (
    <div className='mx-auto max-w-2xl shrink-0 lg:mx-0 lg:max-w-xl'>
      <div className='mt-8 sm:mt-12 lg:mt-16'>
        <Link
          href='/my-filters/new-filter'
          className='group mb-8 flex max-w-fit items-center justify-center overflow-hidden rounded-full border border-border bg-background/80 px-7 py-2 shadow-md backdrop-blur transition-colors hover:bg-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none'
        >
          <p className='flex items-center text-sm font-semibold text-muted-foreground'>
            {furnace && (
              <ItemIcon
                imagePath={furnace.imagePath}
                version={furnace.iconVersion}
                size='small'
                alt=''
                width={24}
                height={24}
                unoptimized
                className='-my-1 mr-1.5 size-6 shrink-0 object-contain select-none'
              />
            )}
            <span>
              Output containers
              <span className='hidden sm:inline'>
                {" "}
                and Perfect smelting
              </span>{" "}
              are here!
            </span>
            <span className='ml-1 inline-flex items-center gap-1'>
              <span className='bg-linear-to-br from-[#4cc9f0] to-[#4361ee] bg-clip-text text-transparent'>
                Try it
              </span>
              <svg
                className='size-3.5 shrink-0 transition-transform group-hover:translate-x-px'
                width='24'
                height='24'
                viewBox='0 0 24 24'
                fill='none'
                xmlns='http://www.w3.org/2000/svg'
                aria-hidden='true'
              >
                <defs>
                  <linearGradient
                    id='heroPillTryItArrowGradient'
                    x1='0'
                    y1='0'
                    x2='24'
                    y2='24'
                    gradientUnits='userSpaceOnUse'
                  >
                    <stop stopColor='#4cc9f0' />
                    <stop offset='1' stopColor='#4361ee' />
                  </linearGradient>
                </defs>
                <path
                  d='M5 12h14'
                  stroke='url(#heroPillTryItArrowGradient)'
                  strokeWidth='2'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                />
                <path
                  d='m12 5 7 7-7 7'
                  stroke='url(#heroPillTryItArrowGradient)'
                  strokeWidth='2'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                />
              </svg>
            </span>
          </p>
        </Link>
        <Typography
          variant='h1'
          className='bg-clip-text font-extrabold text-balance sm:text-5xl'
        >
          Streamline Your{" "}
          <span className='bg-linear-to-br from-[#4cc9f0] to-[#4361ee] bg-clip-text text-transparent'>
            Rust Base Automation
          </span>{" "}
          with Ease
        </Typography>
        <p className='mt-6 text-lg text-muted-foreground'>
          Tired of spending hours setting up conveyor filters every wipe? Our
          application lets you create, edit, and share custom conveyor setups
          effortlessly. Browse a public directory, save your favorite filters,
          and export configurations directly into Rust for a seamless and
          efficient loot sorting experience. Revolutionize your gameplay and
          reclaim your time!
        </p>
        <div className='mt-10 flex items-center gap-x-6'>
          <SignedIn>
            <Link href='/my-filters' className={buttonVariants()}>
              Go to My Filters
            </Link>
          </SignedIn>
          <SignedOut>
            <Button type='button' render={<SignUpButton />}>
              Get Started Now
            </Button>
          </SignedOut>
          <Link
            href='/filters'
            className={cn(buttonVariants({ variant: "link" }), "group")}
          >
            Browse Filters
            <ArrowRight className='transition-transform group-hover:translate-x-0.5' />
          </Link>
        </div>
        <div className='mt-8'>
          <DonateCTA />
        </div>
      </div>
    </div>
  );
}
