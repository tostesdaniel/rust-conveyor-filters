/** tRPC error message for a signed-in user who has not linked Steam yet. */
export const STEAM_REQUIRED = "STEAM_REQUIRED";

/** The gate screen, which offers only Steam linking and sign-out. */
export const STEAM_GATE_PATH = "/auth/link-steam";

export const SIGN_IN_PATH = "/auth/sign-in";

export const LEGACY_SIGN_IN_PATH = "/auth/legacy-sign-in";

export const ACCOUNT_SETTINGS_PATH = "/account";

/** The signed-in user as protected procedures and pages see them. */
export interface ViewerSession {
  userId: string;
  /** Signed in without Steam, so only the gate, linking and sign-out work. */
  needsSteam: boolean;
}

export function viewerFromAuthSession(
  session: { user: { id: string; steamId?: string | null } } | null,
): ViewerSession | null {
  if (!session) return null;
  return { userId: session.user.id, needsSteam: !session.user.steamId };
}
