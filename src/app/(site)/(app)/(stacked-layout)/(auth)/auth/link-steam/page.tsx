import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { LEGACY_SIGN_IN_PATH } from "@/auth/gate";
import { steamLinkErrorMessage } from "@/auth/legacy/messages";
import { isAuthRouteEnabled } from "@/auth/route";

import { deployEnv } from "@/lib/deploy-env";

import { SteamGate } from "./steam-gate";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Link your Steam account",
};

interface LinkSteamPageProps {
  searchParams: Promise<{ error?: string; username?: string }>;
}

export default async function LinkSteamPage({
  searchParams,
}: LinkSteamPageProps) {
  if (!isAuthRouteEnabled(deployEnv)) notFound();

  const { auth } = await import("@/auth/server");
  const session = await auth.api.getSession({
    headers: await headers(),
    query: { disableCookieCache: true },
  });
  if (!session) redirect(LEGACY_SIGN_IN_PATH);
  if (session.user.steamId) redirect("/");

  const { error, username } = await searchParams;

  return (
    <main className='w-full max-w-md py-16'>
      <SteamGate
        error={error ? steamLinkErrorMessage(error, username) : null}
      />
    </main>
  );
}
