import { describe, expect, it } from "vitest";

import {
  clerkDiscordUser,
  clerkGoogleUser,
  clerkProxied,
  clerkUser,
  discordAccount,
  googleAccount,
} from "./fixtures";
import { planUserImport } from "./plan";

describe("planUserImport", () => {
  it("imports a Discord-only user with their Discord name, avatar and account", () => {
    const plan = planUserImport(
      clerkDiscordUser({
        id: "user_discord1",
        username: "rustplayer",
        created_at: Date.UTC(2024, 0, 15, 12, 0, 0),
      }),
    );

    expect(plan.signInPath).toBe("discord");
    expect(plan.user).toMatchObject({
      id: "user_discord1",
      username: "rustplayer",
      name: "discordplayer",
      email: "player@example.com",
      emailVerified: true,
      image: "https://cdn.discordapp.com/avatars/180000000000000001/abc.png",
      createdAt: new Date("2024-01-15T12:00:00.000Z"),
    });
    expect(plan.accounts).toEqual([
      {
        providerId: "discord",
        accountId: "180000000000000001",
        userId: "user_discord1",
        name: "discordplayer",
      },
    ]);
  });

  it.each([
    "https://img.clerk.com/not-a-proxy-link",
    clerkProxied("https://example.com/avatar.png"),
    "",
  ])("drops an avatar that isn't hosted by Discord: %s", (image_url) => {
    const plan = planUserImport(
      clerkDiscordUser({ external_accounts: [discordAccount({ image_url })] }),
    );

    expect(plan.user.image).toBeNull();
  });

  it("imports a Google-only user under their Username, without their Google name or photo", () => {
    const plan = planUserImport(
      clerkGoogleUser({ id: "user_google1", username: "janes-filters" }),
    );

    expect(plan.signInPath).toBe("google");
    expect(plan.user).toMatchObject({
      name: "janes-filters",
      image: null,
    });
    expect(plan.accounts).toEqual([
      {
        providerId: "google",
        accountId: "104000000000000000001",
        userId: "user_google1",
        name: null,
      },
    ]);
  });

  it("imports both linked accounts of a Discord plus Google user, naming only the Discord one, and counts them as Discord", () => {
    const plan = planUserImport(
      clerkGoogleUser({
        id: "user_both",
        external_accounts: [googleAccount(), discordAccount()],
      }),
    );

    expect(plan.signInPath).toBe("discord");
    expect(plan.user.name).toBe("discordplayer");
    expect(plan.accounts).toEqual([
      {
        providerId: "google",
        accountId: "104000000000000000001",
        userId: "user_both",
        name: null,
      },
      {
        providerId: "discord",
        accountId: "180000000000000001",
        userId: "user_both",
        name: "discordplayer",
      },
    ]);
  });

  it("imports a password-only user with no accounts and no password", () => {
    const plan = planUserImport(
      clerkUser({ username: "pw-user", password_enabled: true }),
    );

    expect(plan.signInPath).toBe("password");
    expect(plan.accounts).toEqual([]);
    expect(plan.user).toMatchObject({ name: "pw-user", image: null });
    expect(plan.user).not.toHaveProperty("password");
  });

  it("counts a user with no password and no linked accounts as email code only", () => {
    const plan = planUserImport(clerkUser({ password_enabled: false }));

    expect(plan.signInPath).toBe("email-code");
    expect(plan.accounts).toEqual([]);
  });

  it("keeps an unverified primary email unverified", () => {
    const plan = planUserImport(
      clerkUser({
        primary_email_address_id: "idn_b",
        email_addresses: [
          {
            id: "idn_a",
            email_address: "old@example.com",
            verification: { status: "verified" },
          },
          {
            id: "idn_b",
            email_address: "new@example.com",
            verification: { status: "unverified" },
          },
        ],
      }),
    );

    expect(plan.user).toMatchObject({
      email: "new@example.com",
      emailVerified: false,
    });
  });

  it("gives a user with no email an unverified placeholder address", () => {
    const plan = planUserImport(
      clerkDiscordUser({
        id: "user_NoEmail",
        primary_email_address_id: null,
        email_addresses: [],
      }),
    );

    expect(plan.user).toMatchObject({
      email: "user_noemail@clerk.placeholder.invalid",
      emailVerified: false,
    });
  });

  it("starts with every entitlement off when Clerk has no metadata", () => {
    const plan = planUserImport(clerkUser({ public_metadata: null }));

    expect(plan.user).toMatchObject({
      isSubscriber: false,
      isDonator: false,
      isLegacyDonator: false,
      isServerBooster: false,
      isAdFree: false,
      verifiedType: null,
    });
    expect(plan.isPaynowCustomer).toBe(false);
  });

  it.each([
    "isSubscriber",
    "isDonator",
    "isLegacyDonator",
    "isServerBooster",
    "isAdFree",
  ] as const)("carries the %s flag over", (flag) => {
    const plan = planUserImport(
      clerkUser({ public_metadata: { [flag]: true } }),
    );

    expect(plan.user[flag]).toBe(true);
    const others = [
      "isSubscriber",
      "isDonator",
      "isLegacyDonator",
      "isServerBooster",
      "isAdFree",
    ].filter((other) => other !== flag);
    for (const other of others) {
      expect(plan.user).toHaveProperty(other, false);
    }
  });

  it.each(["official", "content_creator", "contributor"])(
    "carries the %s verified type over",
    (verifiedType) => {
      const plan = planUserImport(
        clerkUser({ public_metadata: { verifiedType } }),
      );

      expect(plan.user.verifiedType).toBe(verifiedType);
    },
  );

  it("drops a verified type the site doesn't know", () => {
    const plan = planUserImport(
      clerkUser({ public_metadata: { verifiedType: "moderator" } }),
    );

    expect(plan.user.verifiedType).toBeNull();
  });

  it("marks a user with a PayNow customer id as a PayNow customer", () => {
    const plan = planUserImport(
      clerkUser({ public_metadata: { paynowCustomerId: "cus_123" } }),
    );

    expect(plan.isPaynowCustomer).toBe(true);
  });

  it("strips the oauth_ prefix and imports only Discord and Google accounts", () => {
    const plan = planUserImport(
      clerkUser({
        id: "user_many",
        external_accounts: [
          discordAccount({ provider: "oauth_discord", provider_user_id: "d1" }),
          googleAccount({ provider: "oauth_google", provider_user_id: "g1" }),
          discordAccount({ provider: "oauth_github", provider_user_id: "gh1" }),
        ],
      }),
    );

    expect(plan.accounts.map((a) => [a.providerId, a.accountId])).toEqual([
      ["discord", "d1"],
      ["google", "g1"],
    ]);
  });

  it("leaves out a linked account whose OAuth never completed", () => {
    const plan = planUserImport(
      clerkUser({
        password_enabled: true,
        external_accounts: [
          discordAccount({ verification: { status: "unverified" } }),
        ],
      }),
    );

    expect(plan.accounts).toEqual([]);
    expect(plan.signInPath).toBe("password");
    expect(plan.user.image).toBeNull();
  });

  it("keeps a Username with a dash and 39 characters exactly as it is", () => {
    const username = "a-very-long-username-from-clerk-1234567";
    expect(username).toHaveLength(39);

    const plan = planUserImport(clerkGoogleUser({ username }));

    expect(plan.user.username).toBe(username);
    expect(plan.user.name).toBe(username);
  });

  it("never uses a Google name as the Display name", () => {
    const linkedWithoutDiscordName = planUserImport(
      clerkGoogleUser({
        username: "quiet-builder",
        external_accounts: [
          googleAccount(),
          discordAccount({ username: null }),
        ],
      }),
    );
    const noUsername = planUserImport(clerkGoogleUser({ username: null }));

    expect(linkedWithoutDiscordName.user.name).toBe("quiet-builder");
    expect(noUsername.user.name).not.toMatch(/Jane|Doe/);
    expect(noUsername.user.name).not.toBe("");
  });

  it("keeps the tours a user has already seen", () => {
    const plan = planUserImport(
      clerkUser({ unsafe_metadata: { seenTours: ["container", 7, "oven"] } }),
    );

    expect(plan.user.seenTours).toEqual(["container", "oven"]);
    expect(planUserImport(clerkUser()).user.seenTours).toEqual([]);
  });

  it("keeps a user banned in Clerk banned", () => {
    expect(planUserImport(clerkUser({ banned: true })).user.banned).toBe(true);
    expect(planUserImport(clerkUser()).user.banned).toBe(false);
  });
});
