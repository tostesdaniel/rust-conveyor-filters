import type { DiscordProfile } from "better-auth/social-providers";

export interface DiscordIdentity {
  name: string;
  image: string | null;
}

const KEEP_MS = 5 * 60 * 1000;

const recent = new Map<string, DiscordIdentity & { seenAt: number }>();

/** Keeps the name and avatar of a Discord profile an OAuth callback just fetched, for the account hooks to read. */
export function rememberDiscordProfile(profile: DiscordProfile, now = Date.now()) {
  for (const [id, entry] of recent) {
    if (now - entry.seenAt > KEEP_MS) recent.delete(id);
  }
  recent.set(profile.id, {
    name: profile.global_name || profile.username,
    image: profile.image_url || null,
    seenAt: now,
  });
}

export function recentDiscordProfile(
  discordId: string,
  now = Date.now(),
): DiscordIdentity | null {
  const entry = recent.get(discordId);
  if (!entry || now - entry.seenAt > KEEP_MS) return null;
  return { name: entry.name, image: entry.image };
}
