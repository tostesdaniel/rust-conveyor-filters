import Link from "next/link";
import { requireAdmin } from "@/auth/admin";
import { api } from "@/trpc/server";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { UserAvatar } from "./user-avatar";

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  await requireAdmin();
  const { q } = await searchParams;
  const query = (typeof q === "string" ? q : "").trim();
  const results = query ? await api.admin.searchUsers({ query }) : null;

  return (
    <section className='flex flex-col gap-4'>
      <form className='flex gap-2' role='search'>
        <Input
          name='q'
          defaultValue={query}
          placeholder='Username, SteamID or email'
          aria-label='Search users'
          autoFocus
          maxLength={200}
        />
        <Button type='submit'>Search</Button>
      </form>

      {results && results.length === 0 && (
        <p className='text-muted-foreground'>No users match “{query}”.</p>
      )}
      {results && results.length > 0 && (
        <ul className='divide-y rounded-lg border'>
          {results.map((result) => (
            <li key={result.id}>
              <Link
                href={`/admin/users/${encodeURIComponent(result.id)}`}
                className='flex items-center gap-3 p-3 hover:bg-muted/50'
              >
                <UserAvatar name={result.name} image={result.image} />
                <div className='flex min-w-0 flex-1 flex-col'>
                  <span className='truncate font-medium'>
                    {result.name}{" "}
                    <span className='text-muted-foreground'>
                      @{result.username ?? "no-username"}
                    </span>
                  </span>
                  <span className='truncate text-sm text-muted-foreground'>
                    {result.email}
                    {result.steamId && ` · Steam ${result.steamId}`}
                  </span>
                </div>
                {result.banned && <Badge variant='destructive'>Banned</Badge>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
