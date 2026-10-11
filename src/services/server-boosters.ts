import { DISCORD_GUILD_ID } from "@/config/constants";

// No "server-only" here: the gateway bot imports this outside Next.js, where
// that package throws on import.

const DISCORD_MEMBER_PAGE_SIZE = 1000;

type DiscordGuildMember = {
  user: { id: string };
  premium_since: string | null;
};

export type BoosterCandidate = {
  clerkUserId: string;
  discordUserId: string | null;
  isBooster: boolean;
};

export type BoosterChange = {
  clerkUserId: string;
  isBooster: boolean;
};

export type BoosterUserSource = {
  listCandidates(): Promise<BoosterCandidate[]>;
  setServerBooster(userId: string, isBooster: boolean): Promise<void>;
};

export async function fetchBoostingDiscordIds(
  token: string,
  fetchImpl: typeof fetch = fetch,
): Promise<Set<string>> {
  const boosting = new Set<string>();
  let after = "0";

  for (;;) {
    const response = await fetchImpl(
      `https://discord.com/api/v10/guilds/${DISCORD_GUILD_ID}/members?limit=${DISCORD_MEMBER_PAGE_SIZE}&after=${after}`,
      { headers: { Authorization: `Bot ${token}` } },
    );
    // Throwing matters: an empty member list would revoke every booster.
    if (!response.ok) {
      throw new Error(
        `Failed to list guild members: ${response.status} ${await response.text()}`,
      );
    }

    const members = (await response.json()) as DiscordGuildMember[];
    for (const member of members) {
      if (member.premium_since) boosting.add(member.user.id);
    }

    if (members.length < DISCORD_MEMBER_PAGE_SIZE) return boosting;
    after = members[members.length - 1].user.id;
  }
}

export function planBoosterChanges(
  candidates: BoosterCandidate[],
  boosting: Set<string>,
): BoosterChange[] {
  return candidates.flatMap(({ clerkUserId, discordUserId, isBooster }) => {
    const shouldBoost = discordUserId !== null && boosting.has(discordUserId);
    return shouldBoost === isBooster
      ? []
      : [{ clerkUserId, isBooster: shouldBoost }];
  });
}

async function applyBoosterChanges(
  users: BoosterUserSource,
  changes: BoosterChange[],
) {
  for (const { clerkUserId, isBooster } of changes) {
    await users.setServerBooster(clerkUserId, isBooster);
    console.log(
      `boosters: ${isBooster ? "granted" : "revoked"} Server booster status for ${clerkUserId}`,
    );
  }
}

export async function syncServerBoosters(
  users: BoosterUserSource,
  discordToken: string,
): Promise<BoosterChange[]> {
  const [boosting, candidates] = await Promise.all([
    fetchBoostingDiscordIds(discordToken),
    users.listCandidates(),
  ]);
  const changes = planBoosterChanges(candidates, boosting);
  await applyBoosterChanges(users, changes);
  return changes;
}

/** Single-member version for gateway events; skips the guild member listing. */
export async function syncServerBooster(
  users: BoosterUserSource,
  discordUserId: string,
  isBoosting: boolean,
): Promise<BoosterChange[]> {
  const candidates = (await users.listCandidates()).filter(
    (candidate) => candidate.discordUserId === discordUserId,
  );
  const changes = planBoosterChanges(
    candidates,
    new Set(isBoosting ? [discordUserId] : []),
  );
  await applyBoosterChanges(users, changes);
  return changes;
}
