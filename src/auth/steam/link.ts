import type { GenericEndpointContext, User } from "better-auth";

export const STEAM_PROVIDER_ID = "steam";

export type SteamLinkResult =
  | { ok: true; user: User }
  | {
      ok: false;
      error:
        | "unable_to_link_account"
        | "account_already_linked_to_different_user"
        | "steam_already_linked";
      /** Username of the account that already has this SteamID. */
      ownerUsername?: string;
    };

/** Links a SteamID to a user and copies the Steam Display name and avatar onto them. */
export async function linkSteamToUser(
  c: GenericEndpointContext,
  userId: string,
  steam: { steamId: string; name?: string; image?: string | null },
): Promise<SteamLinkResult> {
  const { steamId, ...profile } = steam;
  const adapter = c.context.internalAdapter;
  const owner = await adapter.findAccountOwnerByKey({
    providerId: STEAM_PROVIDER_ID,
    accountId: steamId,
  });
  if (owner?.kind === "orphaned") {
    return { ok: false, error: "unable_to_link_account" };
  }
  if (owner && owner.user.id !== userId) {
    const ownerUsername = (owner.user as { username?: string | null }).username;
    return {
      ok: false,
      error: "account_already_linked_to_different_user",
      ...(ownerUsername && { ownerUsername }),
    };
  }
  const current = await adapter.findUserById(userId);
  const linkedSteamId = (current as { steamId?: string | null } | null)
    ?.steamId;
  if (!current) return { ok: false, error: "unable_to_link_account" };
  if (linkedSteamId && linkedSteamId !== steamId) {
    return { ok: false, error: "steam_already_linked" };
  }
  if (!owner) {
    await adapter.linkAccount({
      userId,
      providerId: STEAM_PROVIDER_ID,
      accountId: steamId,
    });
  }
  const user = await adapter.updateUser(userId, { steamId, ...profile });
  return { ok: true, user: user ?? current };
}
