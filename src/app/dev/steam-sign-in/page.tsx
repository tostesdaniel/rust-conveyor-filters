import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isAuthRouteEnabled } from "@/auth/route";

import { deployEnv } from "@/lib/deploy-env";

import { SteamSignInTracer } from "./steam-sign-in-tracer";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Steam sign-in",
  robots: { index: false, follow: false },
};

export default function SteamSignInPage() {
  if (!isAuthRouteEnabled(deployEnv)) notFound();

  return (
    <main className='mx-auto flex max-w-md flex-col gap-6 px-4 py-16'>
      <h1 className='text-2xl font-semibold'>Steam sign-in</h1>
      <SteamSignInTracer />
    </main>
  );
}
