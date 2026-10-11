import type { BetterAuthOptions } from "better-auth";
import type { DiscordProfile } from "better-auth/social-providers";

import type { OAuthApp } from "../create-auth";

export function discordPlaceholderEmail(discordId: string) {
  return `${discordId}@discord.placeholder.invalid`;
}

/**
 * Discord and Google for Legacy sign-in only: neither creates users, and an
 * email only links accounts when the provider says it is verified.
 */
export function legacySocialProviders(apps: {
  discord?: OAuthApp;
  google?: OAuthApp;
}): BetterAuthOptions["socialProviders"] {
  return {
    ...(apps.discord && {
      discord: {
        ...apps.discord,
        disableSignUp: true,
        mapProfileToUser: (profile: DiscordProfile) =>
          profile.email && profile.verified
            ? {}
            : {
                email: discordPlaceholderEmail(profile.id),
                emailVerified: false,
              },
      },
    }),
    ...(apps.google && {
      google: { ...apps.google, disableSignUp: true },
    }),
  };
}
