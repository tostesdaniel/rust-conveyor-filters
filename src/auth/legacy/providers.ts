import type { BetterAuthOptions } from "better-auth";
import type { DiscordProfile } from "better-auth/social-providers";

import { rememberDiscordProfile } from "../account/discord-profiles";
import type { OAuthApp } from "../create-auth";

export function discordPlaceholderEmail(discordId: string) {
  return `${discordId}@discord.placeholder.invalid`;
}

export function legacySocialProviders(apps: {
  discord?: OAuthApp;
  google?: OAuthApp;
}): BetterAuthOptions["socialProviders"] {
  return {
    ...(apps.discord && {
      discord: {
        ...apps.discord,
        disableSignUp: true,
        mapProfileToUser: (profile: DiscordProfile) => {
          rememberDiscordProfile(profile);
          return profile.email && profile.verified
            ? {}
            : {
                email: discordPlaceholderEmail(profile.id),
                emailVerified: false,
              };
        },
      },
    }),
    ...(apps.google && {
      google: { ...apps.google, disableSignUp: true },
    }),
  };
}
