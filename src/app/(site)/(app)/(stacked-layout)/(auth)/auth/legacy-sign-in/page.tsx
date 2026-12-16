import type { Metadata } from "next";
import { headers } from "next/headers";
import { legacySignInErrorMessage } from "@/auth/legacy/messages";

import { LegacySignIn } from "./legacy-sign-in";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in the old way",
};

interface LegacySignInPageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function LegacySignInPage({
  searchParams,
}: LegacySignInPageProps) {
  const { auth } = await import("@/auth/server");
  const held = await auth.api.getSteamHeldIdentity({
    headers: await headers(),
  });
  const { error } = await searchParams;

  return (
    <main className='w-full max-w-md py-16'>
      <LegacySignIn
        heldSteamName={held?.name ?? null}
        providers={{
          discord: !!process.env.DISCORD_CLIENT_ID,
          google: !!process.env.GOOGLE_CLIENT_ID,
        }}
        error={error ? legacySignInErrorMessage(error) : null}
      />
    </main>
  );
}
