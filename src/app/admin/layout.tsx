import type { Metadata } from "next";
import { getAdminAccess } from "@/auth/admin";

import { AdminSignIn } from "./admin-sign-in";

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
      {access.kind === "admin" ? children : <AdminSignIn />}
    </main>
  );
}
