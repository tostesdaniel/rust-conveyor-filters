import "server-only";

import { headers as requestHeaders } from "next/headers";
import { redirect } from "next/navigation";
import {
  SIGN_IN_PATH,
  STEAM_GATE_PATH,
  viewerFromAuthSession,
  type ViewerSession,
} from "@/auth/gate";

/** Pass the request headers where `next/headers` isn't available. */
export async function getCurrentSession(
  headers?: Headers,
): Promise<ViewerSession | null> {
  const { auth } = await import("@/auth/server");
  const session = await auth.api.getSession({
    headers: headers ?? (await requestHeaders()),
  });
  return viewerFromAuthSession(session);
}

/** Sends a signed-out visitor to sign-in, and a user without Steam to the gate, instead of returning. */
export async function requireUserId(): Promise<string> {
  const session = await getCurrentSession();
  if (!session) redirect(SIGN_IN_PATH);
  if (session.needsSteam) redirect(STEAM_GATE_PATH);
  return session.userId;
}
