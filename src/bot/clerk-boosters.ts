import type { BoosterUserSource } from "@/services/server-boosters";
import type { ClerkClient, User } from "@clerk/backend";

const USER_PAGE_SIZE = 500;

function linkedDiscordIdOf(user: User) {
  return (
    user.externalAccounts?.find(
      (account) => account.provider === "oauth_discord",
    )?.providerUserId ?? null
  );
}

function isServerBoosterOf(user: User) {
  return !!(user.publicMetadata as { isServerBooster?: boolean } | null)
    ?.isServerBooster;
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
          const discordUserId = linkedDiscordIdOf(user);
          const isBooster = isServerBoosterOf(user);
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
