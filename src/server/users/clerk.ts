import type { BoosterUserSource } from "@/services/server-boosters";
import type { ClerkClient, User } from "@clerk/backend";

import type { Entitlements, VerifiedType } from "@/types/badges";

// No "server-only" here: the gateway bot imports this outside Next.js.

const USER_PAGE_SIZE = 500;

export function linkedDiscordAccountOf(user: User) {
  return (
    user.externalAccounts?.find(
      (account) => account.provider === "oauth_discord",
    ) ?? null
  );
}

export function entitlementsOf(user: User): Entitlements {
  const meta = (user.publicMetadata ?? {}) as UserPublicMetadata;
  return {
    verifiedType: (meta.verifiedType as VerifiedType | undefined) ?? null,
    isSubscriber: !!meta.isSubscriber,
    isDonator: !!meta.isDonator,
    isLegacyDonator: !!meta.isLegacyDonator,
    isServerBooster: !!meta.isServerBooster,
    isAdFree: !!meta.isAdFree,
  };
}

export function clerkBoosterUserSource(clerk: ClerkClient): BoosterUserSource {
  return {
    // Keeps flagged users with no Discord link, so unlinking also revokes.
    async listCandidates() {
      const candidates = [];
      for (let offset = 0; ; offset += USER_PAGE_SIZE) {
        const { data } = await clerk.users.getUserList({
          limit: USER_PAGE_SIZE,
          offset,
        });

        for (const user of data) {
          const discordUserId =
            linkedDiscordAccountOf(user)?.providerUserId ?? null;
          const isBooster = entitlementsOf(user).isServerBooster;
          if (discordUserId || isBooster) {
            candidates.push({ clerkUserId: user.id, discordUserId, isBooster });
          }
        }

        if (data.length < USER_PAGE_SIZE) return candidates;
      }
    },

    async setServerBooster(userId, isBooster) {
      await clerk.users.updateUserMetadata(userId, {
        publicMetadata: { isServerBooster: isBooster },
      });
    },
  };
}
