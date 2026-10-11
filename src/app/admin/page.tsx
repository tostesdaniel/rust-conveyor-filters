import { requireAdmin } from "@/auth/admin";

import { AdminSignOut } from "./admin-sign-out";

export default async function AdminPage() {
  const session = await requireAdmin();

  return (
    <header className='flex items-center justify-between gap-4'>
      <h1 className='text-2xl font-semibold'>Admin</h1>
      <div className='flex items-center gap-3 text-sm text-muted-foreground'>
        <span>{session.user.name}</span>
        <AdminSignOut />
      </div>
    </header>
  );
}
