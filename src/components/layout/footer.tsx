import Link from "next/link";
import { HeartIcon } from "lucide-react";

import { pineConfig, type PinePlacement } from "@/config/pine";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Icons } from "@/components/shared/icons";

type FooterLink = {
  name: string;
  href: string;
  /** When set, attributes the click to this Pine placement for Rybbit. */
  pinePlacement?: PinePlacement;
};

const navigation: FooterLink[] = [
  { name: "Privacy Policy", href: "/privacy-policy" },
  { name: "Steam Guide", href: "/steam-guide" },
  {
    name: pineConfig.copy.footerLinkLabel,
    href: "/hosting",
    pinePlacement: "footer",
  },
  { name: "Donate", href: "/donate" },
];

/** Rybbit attributes for a Pine-tagged footer link, or nothing for plain nav. */
function rybbitProps(placement: PinePlacement | undefined) {
  return placement
    ? {
        "data-rybbit-event": "pine_promo_clicked",
        "data-rybbit-prop-placement": placement,
      }
    : {};
}

export function Footer() {
  return (
    <footer className='pb-[env(safe-area-inset-bottom)]'>
      <div className='mx-auto max-w-(--breakpoint-xl) overflow-hidden px-6 py-12 min-[800px]:flex min-[800px]:items-center min-[800px]:justify-between min-[800px]:gap-x-6 lg:px-8'>
        <nav
          aria-label='Footer'
          className='columns-2 min-[800px]:order-2 sm:flex sm:justify-center sm:space-x-2 lg:space-x-12'
        >
          {navigation.map((item) => {
            // Highlight the Pine "Hosting" link with a shimmering primary tint
            // so it stands apart from its plain siblings.
            const label =
              item.pinePlacement === "footer" ? (
                <span className='pine-shimmer font-medium'>{item.name}</span>
              ) : (
                item.name
              );
            return (
              <div key={item.name} className='grid-cols-2'>
                {item.href.startsWith("https://") ? (
                  <a
                    href={item.href}
                    target='_blank'
                    rel='noopener noreferrer'
                    className={buttonVariants({ variant: "link" })}
                  >
                    {label}
                  </a>
                ) : (
                  <Link
                    href={item.href}
                    {...rybbitProps(item.pinePlacement)}
                    className={cn(
                      buttonVariants({ variant: "link" }),
                      cn(
                        item.href === "/contact" &&
                          "pointer-events-none opacity-50",
                      ),
                    )}
                  >
                    {label}
                  </Link>
                )}
              </div>
            );
          })}
        </nav>
        <div className='mt-4 flex justify-center gap-x-6 min-[800px]:order-3 min-[800px]:mt-0'>
          <a
            href={siteConfig.links.discord}
            target='_blank'
            rel='noopener noreferrer'
            aria-label={`Discord Community of ${siteConfig.name}`}
          >
            <div
              className={cn(
                buttonVariants({ variant: "ghost" }),
                "w-9 px-0",
                "transition-colors hover:bg-transparent hover:text-foreground/85",
              )}
            >
              <Icons.Discord className='size-5' />
              <span className='sr-only'>Discord Server</span>
            </div>
          </a>
          <a
            href={siteConfig.links.repo}
            target='_blank'
            rel='noopener noreferrer'
            aria-label='GitHub repository of rust-conveyor-filters'
          >
            <div
              className={cn(
                buttonVariants({ variant: "ghost" }),
                "w-9 px-0",
                "transition-colors hover:bg-transparent hover:text-foreground/85",
              )}
            >
              <Icons.GitHub className='size-5' />
              <span className='sr-only'>GitHub</span>
            </div>
          </a>
        </div>
        <div className='mt-8 flex flex-col items-center min-[800px]:order-1 min-[800px]:mt-0 min-[800px]:items-start'>
          <p className='mt-2 flex items-center justify-center gap-x-1 text-center text-xs leading-5'>
            Made with{" "}
            <HeartIcon
              aria-label='love'
              className='inline size-3'
              fill='red'
              strokeWidth={0}
            />
            by
            <a
              href={siteConfig.links.steam}
              target='_blank'
              rel='noopener noreferrer'
              aria-label='Steam profile of ohTostt'
              className='underline-offset-4 hover:underline'
            >
              <strong>ohTostt</strong>
            </a>
          </p>
        </div>
      </div>
      <div className='border-t border-border/40'>
        <div className='mx-auto max-w-(--breakpoint-2xl) px-6 py-4 lg:px-8'>
          <div className='mb-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-center'>
            <ConsentButtons />
          </div>
          <p className='text-center text-xs leading-5 text-muted-foreground'>
            This app is not affiliated with, endorsed, sponsored, or
            specifically approved by Facepunch Studios. It is an unofficial
            fan-made tool.
          </p>
        </div>
      </div>
    </footer>
  );
}

const consentLinkClassName =
  "h-auto min-h-0 min-w-0 max-w-full whitespace-normal px-0 py-0 text-xs font-normal leading-snug text-muted-foreground underline-offset-4 hover:text-foreground hover:underline";

function ConsentButtons() {
  return (
    <>
      <Button
        id='ncmp-consent-link'
        type='button'
        variant='link'
        className={consentLinkClassName}
      />
      <Button
        data-ccpa-link='1'
        type='button'
        variant='link'
        className={consentLinkClassName}
      />
    </>
  );
}
