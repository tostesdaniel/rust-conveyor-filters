export function displayNameOf(user: {
  name?: string | null;
  username?: string | null;
  hasSteam: boolean;
  hasDiscord: boolean;
}): string | null {
  // Without Steam or Discord, `name` may be a Google name, which is never shown.
  if (user.hasSteam || user.hasDiscord)
    return user.name || user.username || null;
  return user.username ?? null;
}
