import { DISCORD_PROVIDER_ID } from "@/auth/providers";
import type { Database } from "@/db/types";
import type {
  BoosterCandidate,
  BoosterUserSource,
} from "@/services/server-boosters";
import { and, eq, isNotNull, or } from "drizzle-orm";

import { account, user } from "@/db/schema";

export function databaseBoosterUserSource(db: Database): BoosterUserSource {
  return {
    // Keeps flagged users with no Discord link, so unlinking also revokes.
    async listCandidates(): Promise<BoosterCandidate[]> {
      return db
        .select({
          userId: user.id,
          discordUserId: account.accountId,
          isBooster: user.isServerBooster,
        })
        .from(user)
        .leftJoin(
          account,
          and(
            eq(account.userId, user.id),
            eq(account.providerId, DISCORD_PROVIDER_ID),
          ),
        )
        .where(
          or(isNotNull(account.accountId), eq(user.isServerBooster, true)),
        );
    },

    async setServerBooster(userId, isBooster) {
      await db
        .update(user)
        .set({ isServerBooster: isBooster, updatedAt: new Date() })
        .where(eq(user.id, userId));
    },
  };
}
