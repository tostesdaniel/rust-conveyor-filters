export const STEAM_REQUIRED = "STEAM_REQUIRED";

export const STEAM_GATE_PATH = "/auth/link-steam";

export const SIGN_IN_PATH = "/auth/sign-in";

export const LEGACY_SIGN_IN_PATH = "/auth/legacy-sign-in";

export const ACCOUNT_SETTINGS_PATH = "/account";

export interface ViewerSession {
  userId: string;
  needsSteam: boolean;
}

export function viewerFromAuthSession(
  session: { user: { id: string; steamId?: string | null } } | null,
): ViewerSession | null {
  if (!session) return null;
  return { userId: session.user.id, needsSteam: !session.user.steamId };
}
