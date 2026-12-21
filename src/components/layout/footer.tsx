import Link from "next/link";
import { HeartIcon } from "lucide-react";

import { pineConfig, type PinePlacement } from "@/config/pine";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Icons } from "@/components/shared/icons";
import { Logo } from "@/components/shared/logo";

type FooterLink = {
  name: string;
  href: string;
  /** When set, attributes the click to this Pine placement for Rybbit. */
  pinePlacement?: PinePlacement;
};

const exploreLinks: FooterLink[] = [
  { name: "Filters", href: "/filters" },
  { name: "My Filters", href: "/my-filters" },
  { name: "Steam Guide", href: "/steam-guide" },
  {
    name: pineConfig.copy.footerLinkLabel,
    href: "/hosting",
    pinePlacement: "footer",
  },
];

const projectLinks: FooterLink[] = [
  { name: "About", href: "/about" },
  { name: "Feedback", href: "/feedback" },
  { name: "Donate", href: "/donate" },
];

const legalLinks: FooterLink[] = [
  { name: "Privacy Policy", href: "/privacy-policy" },
  { name: "Cookie Policy", href: "/cookie-policy" },
  { name: "Terms of Service", href: "/terms-of-service" },
];

const socialLinks = [
  {
    name: "Discord server",
    href: siteConfig.links.discord,
    Icon: Icons.Discord,
  },
  {
    name: "GitHub repository",
    href: siteConfig.links.repo,
    Icon: Icons.GitHub,
  },
];

const linkClassName =
  "inline-block py-1.5 text-left text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline";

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
    <footer className='border-t border-border/40 pb-[env(safe-area-inset-bottom)]'>
      <div className='mx-auto max-w-(--breakpoint-xl) px-6 py-12 lg:px-8'>
        <div className='flex flex-col gap-10 lg:flex-row lg:justify-between lg:gap-16'>
          <div className='max-w-xs'>
            <Link
              href='/'
              aria-label={siteConfig.name}
              className='inline-block'
            >
              <Logo />
            </Link>
            <p className='mt-4 text-sm text-pretty text-muted-foreground'>
              Build, share and export Industrial Conveyor filters for Rust.
            </p>
            <div className='mt-4 -ml-2 flex gap-1'>
              {socialLinks.map(({ name, href, Icon }) => (
                <a
                  key={name}
                  href={href}
                  target='_blank'
                  rel='noopener noreferrer'
                  aria-label={name}
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "icon" }),
                    "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className='size-5' />
                </a>
              ))}
            </div>
          </div>
          <nav
            aria-label='Footer'
            className='grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-3 lg:gap-x-20'
          >
            <FooterColumn title='Explore' links={exploreLinks} />
            <FooterColumn title='Project' links={projectLinks} />
            <FooterColumn title='Legal' links={legalLinks}>
              <ConsentLinks />
            </FooterColumn>
          </nav>
        </div>
        <div className='mt-10 flex flex-col gap-3 border-t border-border/40 pt-6 text-xs leading-5 text-muted-foreground md:flex-row md:items-start md:justify-between md:gap-10'>
          <p className='max-w-2xl text-pretty'>
            This app is not affiliated with, endorsed, sponsored, or
            specifically approved by Facepunch Studios. It is an unofficial
            fan-made tool.
          </p>
          <p className='flex shrink-0 items-center gap-x-1'>
            Made with{" "}
            <HeartIcon
              aria-label='love'
              className='inline size-3'
              fill='red'
              strokeWidth={0}
            />{" "}
            by
            <a
              href={siteConfig.links.steam}
              target='_blank'
              rel='noopener noreferrer'
              aria-label='Steam profile of ohTostt'
              className='font-bold text-foreground underline-offset-4 hover:underline'
            >
              ohTostt
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({
  title,
  links,
  children,
}: {
  title: string;
  links: FooterLink[];
  children?: React.ReactNode;
}) {
  return (
    <div>
      <h2 className='text-sm font-semibold'>{title}</h2>
      <ul className='mt-3'>
        {links.map(({ name, href, pinePlacement }) => (
          <li key={name}>
            <Link
              href={href}
              {...rybbitProps(pinePlacement)}
              className={linkClassName}
            >
              {pinePlacement ? (
                <span className='pine-shimmer font-medium'>{name}</span>
              ) : (
                name
              )}
            </Link>
          </li>
        ))}
        {children}
      </ul>
    </div>
  );
}

/** NitroPay fills these in for visitors whose region requires them. */
function ConsentLinks() {
  const className =
    "max-w-48 py-1.5 text-sm text-muted-foreground underline-offset-4 transition-colors empty:hidden hover:text-foreground hover:underline [&_button]:cursor-pointer [&_button]:text-left";

  return (
    <>
      <li id='ncmp-consent-link' className={className} />
      <li data-ccpa-link='1' className={className} />
    </>
  );
}
