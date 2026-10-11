import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { isAuthRouteEnabled } from "@/auth/route";

import { deployEnv } from "@/lib/deploy-env";

import { SteamSignInAgain, WelcomeScreen } from "./welcome-screen";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Welcome",
};

export default async function WelcomePage() {
  if (!isAuthRouteEnabled(deployEnv)) notFound();

  const { auth } = await import("@/auth/server");
  const held = await auth.api.getSteamHeldIdentity({
    headers: await headers(),
  });

  return (
    <main className='w-full max-w-md py-16'>
      {held ? (
        <WelcomeScreen
          name={held.name}
          image={held.image}
          suggestedUsername={held.username}
        />
      ) : (
        <SteamSignInAgain />
      )}
    </main>
  );
}
