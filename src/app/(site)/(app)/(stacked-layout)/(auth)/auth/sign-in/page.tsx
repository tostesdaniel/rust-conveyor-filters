import { Suspense } from "react";
import type { Metadata } from "next";

import { SteamSignIn } from "./steam-sign-in";

export const metadata: Metadata = {
  title: "Sign in",
};

export default function SignInPage() {
  return (
    <main className='w-full max-w-md py-16'>
      <Suspense>
        <SteamSignIn />
      </Suspense>
    </main>
  );
}
