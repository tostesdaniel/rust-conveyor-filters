import { TRPCReactProvider } from "@/trpc/react";
import { ClerkProvider } from "@clerk/nextjs";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";

import { LegacySignInBanner } from "@/components/auth/legacy-sign-in-banner";
import { SessionTick } from "@/components/features/donation/session-tick";
import { BannerWrapper } from "@/components/layout/banner-wrapper";
import { SurfaceToolbar } from "@/components/layout/surface-toolbar";

interface SiteLayoutProps {
  children: React.ReactNode;
}

export default function SiteLayout({ children }: SiteLayoutProps) {
  return (
    <ClerkProvider
      signInUrl='/auth/sign-in'
      signInForceRedirectUrl='/my-filters'
      signInFallbackRedirectUrl='/my-filters'
      signUpForceRedirectUrl='/filters'
      signUpFallbackRedirectUrl='/filters'
    >
      <TRPCReactProvider>
        <LegacySignInBanner />
        <div className='isolate flex min-h-svh flex-col'>{children}</div>
        <SessionTick />
        <BannerWrapper />
        {process.env.NEXT_PUBLIC_SURFACE_TOOLBAR === "true" && (
          <SurfaceToolbar />
        )}
        <ReactQueryDevtools initialIsOpen={false} />
      </TRPCReactProvider>
    </ClerkProvider>
  );
}
