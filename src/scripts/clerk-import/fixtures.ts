import type { ClerkExternalAccount, ClerkUserRecord } from "./plan";

/** A Clerk user as the Backend API returns it: a password user with a verified email. */
export function clerkUser(
  overrides: Partial<ClerkUserRecord> = {},
): ClerkUserRecord {
  const id = overrides.id ?? "user_2abcDEFghiJKLmnoPQRstuVWxyz";
  return {
    id,
    username: "rustplayer",
    created_at: Date.UTC(2024, 0, 15, 12, 0, 0),
    updated_at: Date.UTC(2025, 5, 1, 8, 30, 0),
    password_enabled: true,
    banned: false,
    first_name: null,
    last_name: null,
    image_url: "https://img.clerk.com/default-avatar",
    primary_email_address_id: "idn_primary",
    email_addresses: [
      {
        id: "idn_primary",
        email_address: "player@example.com",
        verification: { status: "verified" },
      },
    ],
    external_accounts: [],
    public_metadata: {},
    ...overrides,
  };
}

export function discordAccount(
  overrides: Partial<ClerkExternalAccount> = {},
): ClerkExternalAccount {
  return {
    provider: "oauth_discord",
    provider_user_id: "180000000000000001",
    username: "discordplayer",
    email_address: "player@example.com",
    first_name: "Discord Global Name",
    last_name: "",
    image_url: "https://cdn.discordapp.com/avatars/180000000000000001/abc.png",
    verification: { status: "verified" },
    ...overrides,
  };
}

export function googleAccount(
  overrides: Partial<ClerkExternalAccount> = {},
): ClerkExternalAccount {
  return {
    provider: "oauth_google",
    provider_user_id: "104000000000000000001",
    username: null,
    email_address: "player@example.com",
    first_name: "Jane",
    last_name: "Doe",
    image_url: "https://lh3.googleusercontent.com/a/jane-doe-photo",
    verification: { status: "verified" },
    ...overrides,
  };
}

/** A user who signed up with Discord and has no password. */
export function clerkDiscordUser(overrides: Partial<ClerkUserRecord> = {}) {
  return clerkUser({
    password_enabled: false,
    external_accounts: [discordAccount()],
    ...overrides,
  });
}

/** A user who signed up with Google and has no password. */
export function clerkGoogleUser(overrides: Partial<ClerkUserRecord> = {}) {
  return clerkUser({
    password_enabled: false,
    first_name: "Jane",
    last_name: "Doe",
    image_url: "https://img.clerk.com/jane-doe-photo",
    external_accounts: [googleAccount()],
    ...overrides,
  });
}
