import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { isFreshSession } from "@/auth/account/deletion";
import { discordLinkErrorMessage } from "@/auth/account/messages";
import { SIGN_IN_PATH } from "@/auth/gate";
import { isPlaceholderEmail } from "@/auth/placeholder-email";
import { isAuthRouteEnabled } from "@/auth/route";
import { requireUserId } from "@/server/users";

import { deployEnv } from "@/lib/deploy-env";

import { AccountSettings } from "./account-settings";
import { DeleteAccountCard } from "./delete-account-card";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Account settings",
  robots: { index: false, follow: false },
};

interface AccountPageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function AccountPage({ searchParams }: AccountPageProps) {
  if (!isAuthRouteEnabled(deployEnv)) notFound();
  await requireUserId();

  const { auth } = await import("@/auth/server");
  const requestHeaders = await headers();
  const session = await auth.api.getSession({
    headers: requestHeaders,
    query: { disableCookieCache: true },
  });
  if (!session) redirect(SIGN_IN_PATH);
  const accounts = await auth.api.listUserAccounts({
    headers: requestHeaders,
  });
  const discord = accounts.find((account) => account.providerId === "discord");
  const { error } = await searchParams;

  return (
    <div className='container max-w-2xl py-10'>
      <h1 className='mb-6 text-2xl font-bold tracking-tight'>
        Account settings
      </h1>
      <AccountSettings
        username={session.user.username ?? ""}
        steam={{ name: session.user.name, image: session.user.image ?? null }}
        discord={
          discord
            ? { name: (discord as { name?: string | null }).name ?? null }
            : null
        }
        canLinkDiscord={!!process.env.DISCORD_CLIENT_ID}
        email={
          session.user.emailVerified && !isPlaceholderEmail(session.user.email)
            ? session.user.email
            : null
        }
        error={error ? discordLinkErrorMessage(error) : null}
      />
      <div className='mt-6'>
        <DeleteAccountCard
          username={session.user.username ?? ""}
          freshSession={isFreshSession(session.session.createdAt)}
        />
      </div>
    </div>
  );
}
