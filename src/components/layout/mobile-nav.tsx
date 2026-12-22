"use client";

import { useState } from "react";
import Link, { LinkProps } from "next/link";
import { usePathname } from "next/navigation";
import { Show, SignInButton } from "@clerk/nextjs";
import {
  BoxIcon,
  Filter,
  HeartIcon,
  InfoIcon,
  Menu,
  MessageSquareIcon,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { EngagementPill } from "@/components/features/donation/engagement-pill";
import { MobileFiltersSidebar } from "@/components/features/filters/sidebar/mobile-filters-sidebar";
import { SITE_NAV_ITEMS, type Navigation } from "@/components/layout/header";
import { LegalLinks } from "@/components/layout/legal-links";
import { LogoMark } from "@/components/shared/logo";

type MobileNavigation = Navigation & {
  readonly icon: LucideIcon;
};

const NAV_ICON_MAP = {
  "/filters": BoxIcon,
  "/my-filters": HeartIcon,
  "/feedback": MessageSquareIcon,
  "/about": InfoIcon,
} as const satisfies Record<string, LucideIcon>;

const createMobileNavItems = (): readonly MobileNavigation[] =>
  SITE_NAV_ITEMS.map((item): MobileNavigation => ({
    ...item,
    icon: NAV_ICON_MAP[item.href as keyof typeof NAV_ICON_MAP] ?? Filter,
  }));

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  const mobileNavItems = createMobileNavItems();

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            variant='ghost'
            className='ml-2 w-9 px-0 hover:bg-transparent focus-visible:bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 lg:hidden'
          />
        }
      >
        <Menu className='size-6' />
        <span className='sr-only'>Toggle Menu</span>
      </SheetTrigger>
      <SheetContent
        side='right'
        className='z-99999 grow gap-y-5 overflow-y-auto overscroll-contain pr-[max(1.5rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-6'
      >
        <div className='sr-only'>
          <SheetTitle>Navigation Menu</SheetTitle>
          <SheetDescription>
            Navigate through the app sections and access filtering tools for
            your search.
          </SheetDescription>
        </div>
        <div className='flex h-16 shrink-0 items-center'>
          <LogoMark />
        </div>
        <nav className='flex flex-1 flex-col'>
          <ul className='flex flex-1 flex-col'>
            <li>
              <ul className='-mx-2 space-y-1'>
                {mobileNavItems.map((item, i) => {
                  const IconComponent = item.icon;
                  return (
                    <li key={i}>
                      <MobileLink
                        key={i}
                        href={item.href}
                        onOpenChange={setOpen}
                        className={cn(
                          "w-full",
                          pathname?.startsWith(item.href)
                            ? "text-foreground"
                            : "text-foreground/60",
                        )}
                      >
                        <IconComponent className='size-4' />
                        {item.name}
                      </MobileLink>
                    </li>
                  );
                })}
              </ul>
            </li>
            {pathname === "/filters" && (
              <>
                <Separator className='my-4 w-full md:hidden' />
                <li className='md:hidden'>
                  <MobileFiltersSidebar />
                </li>
              </>
            )}
          </ul>
          <div className='mt-auto flex flex-col gap-3 pt-4'>
            <Show when='signed-out'>
              <div
                className='min-[800px]:hidden'
                onClick={() => setOpen(false)}
              >
                <Button
                  className='w-full'
                  render={
                    <SignInButton
                      fallbackRedirectUrl='/my-filters'
                      signUpFallbackRedirectUrl='/my-filters'
                    />
                  }
                />
              </div>
            </Show>
            <EngagementPill className='w-full justify-center' />
            <LegalLinks
              className='justify-center'
              onNavigate={() => setOpen(false)}
            />
          </div>
        </nav>
      </SheetContent>
    </Sheet>
  );
}

interface MobileLinkProps extends LinkProps {
  onOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
  className?: string;
}

function MobileLink({
  href,
  onOpenChange,
  className,
  children,
  ...props
}: MobileLinkProps) {
  return (
    <Link
      href={href}
      onClick={() => onOpenChange?.(false)}
      {...props}
      className={cn(
        buttonVariants({ variant: "ghost" }),
        cn("justify-start", className),
      )}
    >
      {children}
    </Link>
  );
}
