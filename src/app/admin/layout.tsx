import type { Metadata } from "next";
import Link from "next/link";
import { getAdminAccess } from "@/auth/admin";
import { TRPCReactProvider } from "@/trpc/react";

import { AdminSignIn } from "./admin-sign-in";
import { AdminSignOut } from "./admin-sign-out";

// The admin flag is read at request time, so the build must not prerender the public host's 404.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const access = await getAdminAccess();

  return (
    <main className='mx-auto flex max-w-5xl flex-col gap-6 px-4 py-12'>
      {access.kind === "admin" ? (
        <TRPCReactProvider>
          <header className='flex items-center justify-between gap-4'>
            <Link href='/admin' className='text-2xl font-semibold'>
              Admin
            </Link>
            <div className='flex items-center gap-3 text-sm text-muted-foreground'>
              <span>{access.session.user.name}</span>
              <AdminSignOut />
            </div>
          </header>
          {children}
        </TRPCReactProvider>
      ) : (
        <AdminSignIn />
      )}
    </main>
  );
}
