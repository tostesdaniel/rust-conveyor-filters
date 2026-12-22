import { TRPCReactProvider } from "@/trpc/react";
import { ClerkProvider } from "@clerk/nextjs";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";

import { AdFreeHint } from "@/components/features/donation/ad-free-hint";
import { SessionTick } from "@/components/features/donation/session-tick";
import { CookieNotice } from "@/components/features/privacy/cookie-notice";
import { BannerWrapper } from "@/components/layout/banner-wrapper";
import { SurfaceToolbar } from "@/components/layout/surface-toolbar";
import { MotionProvider } from "@/components/shared/motion-provider";

interface SiteLayoutProps {
  children: React.ReactNode;
}

export default function SiteLayout({ children }: SiteLayoutProps) {
  return (
    <ClerkProvider
      appearance={{
        options: {
          termsPageUrl: "/terms-of-service",
          privacyPageUrl: "/privacy-policy",
        },
      }}
      signInUrl='/auth/sign-in'
      signInForceRedirectUrl='/my-filters'
      signInFallbackRedirectUrl='/my-filters'
      signUpForceRedirectUrl='/filters'
      signUpFallbackRedirectUrl='/filters'
    >
      <TRPCReactProvider>
        <MotionProvider>
          <div className='isolate flex min-h-svh flex-col'>{children}</div>
          <SessionTick />
          <AdFreeHint />
          <BannerWrapper />
          <CookieNotice />
          {process.env.NEXT_PUBLIC_SURFACE_TOOLBAR === "true" && (
            <SurfaceToolbar />
          )}
          <ReactQueryDevtools initialIsOpen={false} />
        </MotionProvider>
      </TRPCReactProvider>
    </ClerkProvider>
  );
}
