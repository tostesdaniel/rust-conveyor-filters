import "server-only";

import { cache } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

import { readHostConfig } from "./host";
import { auth } from "./server";

type Session = NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>>;

export type AdminAccess =
  | { kind: "signed-out" }
  | { kind: "admin"; session: Session };

export const getAdminAccess = cache(async (): Promise<AdminAccess> => {
  const host = readHostConfig(process.env);
  if (host.kind !== "admin") notFound();

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { kind: "signed-out" };
  if (!host.adminUserIds.includes(session.user.id)) notFound();
  return { kind: "admin", session };
});

export async function requireAdmin(): Promise<Session> {
  const access = await getAdminAccess();
  if (access.kind !== "admin") notFound();
  return access.session;
}
