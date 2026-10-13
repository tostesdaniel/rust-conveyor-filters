import {
  createBrowser,
  createTestAuth,
  type Browser,
  type TestAuth,
} from "@/auth/testing";
import {
  clerkDiscordUser,
  clerkGoogleUser,
  clerkUser,
} from "@/scripts/clerk-import/fixtures";
import { planUserImport } from "@/scripts/clerk-import/plan";
import { writeImport } from "@/scripts/clerk-import/write";
import { describe, expect, it } from "vitest";

const DISCORD_ID = "180000000000000001";
const GOOGLE_SUB = "104000000000000000001";

function verifiedEmail(address: string) {
  return {
    primary_email_address_id: "idn_1",
    email_addresses: [
      {
        id: "idn_1",
        email_address: address,
        verification: { status: "verified" },
      },
    ],
  };
}

async function importUsers(t: TestAuth) {
  const { adapter } = await t.auth.$context;
  await writeImport(
    adapter,
    [
      clerkDiscordUser({
        id: "user_discord",
        username: "discord-user",
        ...verifiedEmail("discord@example.com"),
      }),
      clerkGoogleUser({
        id: "user_google",
        username: "google-user",
        ...verifiedEmail("google@example.com"),
      }),
      clerkUser({
        id: "user_password",
        username: "password-user",
        ...verifiedEmail("password@example.com"),
      }),
    ].map(planUserImport),
  );
}

const STEAM_ID = "76561198000000001";

async function linkSteam(t: TestAuth, browser: Browser, steamId = STEAM_ID) {
  const start = await browser.post("/steam/link", { callbackURL: "/" });
  const { url } = (await start.json()) as { url: string };
  return browser.get(t.steam.approve(url, steamId));
}

async function signInWithCode(t: TestAuth, browser: Browser, email: string) {
  await browser.post("/email-otp/send-verification-otp", {
    email,
    type: "sign-in",
  });
  const message = t.email.messages.findLast((m) => m.to === email);
  const otp = /\b(\d{6})\b/.exec(message?.text ?? "")?.[1];
  return browser.post("/sign-in/email-otp", { email, otp });
}

function discordGrant(
  profile: Partial<{
    id: string;
    username: string;
    email: string | null;
    verified: boolean;
  }> = {},
) {
  return {
    provider: "discord" as const,
    profile: {
      id: DISCORD_ID,
      username: "discorduser",
      email: "discord@example.com",
      verified: true,
      ...profile,
    },
  };
}

function googleGrant(
  profile: Partial<{
    sub: string;
    email: string;
    email_verified: boolean;
    name: string;
  }> = {},
) {
  return {
    provider: "google" as const,
    profile: {
      sub: GOOGLE_SUB,
      email: "google@example.com",
      email_verified: true,
      name: "Real Name",
      ...profile,
    },
  };
}

describe("Discord Legacy sign-in", () => {
  it("signs an imported Discord user in and sends them to the gate", async () => {
    const t = createTestAuth();
    await importUsers(t);
    const browser = createBrowser(t.auth);

    const response = await t.signInWithOAuth(browser, discordGrant());

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/auth/link-steam");
    expect((await browser.session())?.user.id).toBe("user_discord");
  });

  it("refuses a Discord account that no imported user has", async () => {
    const t = createTestAuth();
    await importUsers(t);
    const browser = createBrowser(t.auth);

    const response = await t.signInWithOAuth(
      browser,
      discordGrant({ id: "999", email: "stranger@example.com" }),
    );

    expect(response.headers.get("location")).toBe(
      "/auth/legacy-sign-in?error=signup_disabled",
    );
    expect(t.db.user).toHaveLength(3);
    expect(t.db.account).toHaveLength(2);
    expect(await browser.session()).toBeNull();
  });

  it("signs in when Discord gives no email", async () => {
    const t = createTestAuth();
    await importUsers(t);
    const browser = createBrowser(t.auth);

    const response = await t.signInWithOAuth(
      browser,
      discordGrant({ email: null, verified: false }),
    );

    expect(response.headers.get("location")).toBe("/auth/link-steam");
    expect((await browser.session())?.user.id).toBe("user_discord");
  });

  it("links to the imported Google user whose email Discord has verified", async () => {
    const t = createTestAuth();
    await importUsers(t);
    const browser = createBrowser(t.auth);

    const response = await t.signInWithOAuth(
      browser,
      discordGrant({ id: "222", email: "google@example.com" }),
    );

    expect(response.headers.get("location")).toBe("/auth/link-steam");
    expect((await browser.session())?.user.id).toBe("user_google");
    expect(t.db.account).toContainEqual(
      expect.objectContaining({
        providerId: "discord",
        accountId: "222",
        userId: "user_google",
      }),
    );
  });

  it("does not link by an email Discord has not verified", async () => {
    const t = createTestAuth();
    await importUsers(t);
    const browser = createBrowser(t.auth);

    const response = await t.signInWithOAuth(
      browser,
      discordGrant({ id: "222", email: "google@example.com", verified: false }),
    );

    expect(response.headers.get("location")).toContain("error=");
    expect(await browser.session()).toBeNull();
    expect(t.db.account.filter((a) => a.accountId === "222")).toHaveLength(0);
  });
});

describe("Google Legacy sign-in", () => {
  it("signs an imported Google user in and sends them to the gate", async () => {
    const t = createTestAuth();
    await importUsers(t);
    const browser = createBrowser(t.auth);

    const response = await t.signInWithOAuth(browser, googleGrant());

    expect(response.headers.get("location")).toBe("/auth/link-steam");
    expect((await browser.session())?.user.id).toBe("user_google");
  });

  it("refuses a Google account that no imported user has", async () => {
    const t = createTestAuth();
    await importUsers(t);
    const browser = createBrowser(t.auth);

    const response = await t.signInWithOAuth(
      browser,
      googleGrant({ sub: "999", email: "stranger@example.com" }),
    );

    expect(response.headers.get("location")).toBe(
      "/auth/legacy-sign-in?error=signup_disabled",
    );
    expect(t.db.user).toHaveLength(3);
    expect(await browser.session()).toBeNull();
  });

  it("never writes the Google name or photo onto the user", async () => {
    const t = createTestAuth();
    await importUsers(t);
    const before = t.db.user.find((u) => u.id === "user_google")!;
    const { name, image } = before;

    await t.signInWithOAuth(
      createBrowser(t.auth),
      googleGrant({ name: "Jane Realname" }),
    );
    await t.signInWithOAuth(
      createBrowser(t.auth),
      googleGrant({ sub: "777", name: "Jane Realname" }),
    );

    const after = t.db.user.find((u) => u.id === "user_google")!;
    expect(after.name).toBe(name);
    expect(after.name).not.toBe("Jane Realname");
    expect(after.image).toBe(image);
  });
});

describe("Email code Legacy sign-in", () => {
  it("signs the imported password user in", async () => {
    const t = createTestAuth();
    await importUsers(t);
    const browser = createBrowser(t.auth);

    const response = await signInWithCode(t, browser, "password@example.com");

    expect(response.status).toBe(200);
    expect((await browser.session())?.user.id).toBe("user_password");
  });
});

describe("Legacy sign-in to an account that has Steam", () => {
  async function importedWithSteam(
    signIn: (t: TestAuth, b: Browser) => Promise<unknown>,
  ) {
    const t = createTestAuth();
    await importUsers(t);
    const first = createBrowser(t.auth);
    await signIn(t, first);
    await linkSteam(t, first);
    const userId = (await first.session())!.user.id;
    expect(t.db.user.find((u) => u.id === userId)?.steamId).toBe(STEAM_ID);
    const sessionsBefore = t.db.session.length;
    return { t, userId, sessionsBefore };
  }

  it("is refused through Discord before a session is issued", async () => {
    const { t, sessionsBefore } = await importedWithSteam((t, b) =>
      t.signInWithOAuth(b, discordGrant()),
    );
    const browser = createBrowser(t.auth);

    const response = await t.signInWithOAuth(browser, discordGrant());

    const location = new URL(response.headers.get("location")!, "http://x");
    expect(location.pathname).toBe("/auth/legacy-sign-in");
    expect(location.searchParams.get("error")).toBe("SIGNS_IN_WITH_STEAM");
    expect(location.searchParams.get("error_description")).toBe(
      "This account signs in with Steam now",
    );
    expect(await browser.session()).toBeNull();
    expect(t.db.session).toHaveLength(sessionsBefore);
  });

  it("is refused through Google before a session is issued", async () => {
    const { t, sessionsBefore } = await importedWithSteam((t, b) =>
      t.signInWithOAuth(b, googleGrant()),
    );
    const browser = createBrowser(t.auth);

    const response = await t.signInWithOAuth(browser, googleGrant());

    expect(response.headers.get("location")).toContain(
      "error=SIGNS_IN_WITH_STEAM",
    );
    expect(await browser.session()).toBeNull();
    expect(t.db.session).toHaveLength(sessionsBefore);
  });

  it("is refused through an email code before a session is issued", async () => {
    const { t, sessionsBefore } = await importedWithSteam((t, b) =>
      signInWithCode(t, b, "password@example.com"),
    );
    const browser = createBrowser(t.auth);

    const response = await signInWithCode(t, browser, "password@example.com");

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({
      code: "SIGNS_IN_WITH_STEAM",
      message: "This account signs in with Steam now",
    });
    expect(await browser.session()).toBeNull();
    expect(t.db.session).toHaveLength(sessionsBefore);
  });

  it.each([
    [
      "Discord",
      discordGrant({ id: "180000000000000002", email: "password@example.com" }),
    ],
    [
      "Google",
      googleGrant({ sub: "104000000000000000002", email: "password@example.com" }),
    ],
  ])(
    "is refused through %s by matching email, without linking the account",
    async (_, grant) => {
      const { t, userId, sessionsBefore } = await importedWithSteam((t, b) =>
        signInWithCode(t, b, "password@example.com"),
      );
      const accountsBefore = t.db.account.filter((a) => a.userId === userId);
      const browser = createBrowser(t.auth);

      const response = await t.signInWithOAuth(browser, grant);

      expect(response.headers.get("location")).toContain(
        "error=SIGNS_IN_WITH_STEAM",
      );
      expect(t.db.account.filter((a) => a.userId === userId)).toEqual(
        accountsBefore,
      );
      expect(await browser.session()).toBeNull();
      expect(t.db.session).toHaveLength(sessionsBefore);
    },
  );

  it("still signs the account in with Steam", async () => {
    const { t, userId } = await importedWithSteam((t, b) =>
      t.signInWithOAuth(b, discordGrant()),
    );
    const browser = createBrowser(t.auth);

    await t.signInWithSteam(browser, STEAM_ID);

    expect((await browser.session())?.user.id).toBe(userId);
  });
});

describe("The held Steam identity after Legacy sign-in", () => {
  async function heldBrowser(t: TestAuth, steamId = STEAM_ID) {
    t.steam.players.set(steamId, {
      personaname: "Rusty Raider",
      avatarfull: "https://avatars.steamstatic.com/abc_full.jpg",
    });
    const browser = createBrowser(t.auth);
    const response = await t.returnFromSteam(browser, steamId);
    expect(response.headers.get("location")).toBe("/auth/welcome");
    return browser;
  }

  async function heldIdentity(browser: Browser) {
    return (await browser.get("/steam/held-identity")).json();
  }

  it("links to the account Discord signed in to, with no second trip to Steam", async () => {
    const t = createTestAuth();
    await importUsers(t);
    const browser = await heldBrowser(t);
    const steamCalls = t.steam.requests.length;

    await t.signInWithOAuth(browser, discordGrant());

    expect((await browser.session())?.user).toMatchObject({
      id: "user_discord",
      steamId: STEAM_ID,
      name: "Rusty Raider",
      image: "https://avatars.steamstatic.com/abc_full.jpg",
    });
    expect(t.db.account).toContainEqual(
      expect.objectContaining({
        providerId: "steam",
        accountId: STEAM_ID,
        userId: "user_discord",
      }),
    );
    expect(t.steam.requests).toHaveLength(steamCalls);
    expect(await heldIdentity(browser)).toBeNull();
  });

  it("links to the account an email code signed in to", async () => {
    const t = createTestAuth();
    await importUsers(t);
    const browser = await heldBrowser(t);

    await signInWithCode(t, browser, "password@example.com");

    expect((await browser.session())?.user).toMatchObject({
      id: "user_password",
      steamId: STEAM_ID,
    });
  });

  it("is not linked when the SteamID got an account in the meantime", async () => {
    const t = createTestAuth();
    await importUsers(t);
    const browser = await heldBrowser(t);
    await t.signInWithSteam(createBrowser(t.auth), STEAM_ID);

    await t.signInWithOAuth(browser, discordGrant());

    const session = await browser.session();
    expect(session?.user.id).toBe("user_discord");
    expect(session?.user.steamId ?? null).toBeNull();
    expect(t.db.account.filter((a) => a.providerId === "steam")).toHaveLength(
      1,
    );
  });

  it("is kept when Legacy sign-in is refused", async () => {
    const t = createTestAuth();
    await importUsers(t);
    const browser = await heldBrowser(t);

    await t.signInWithOAuth(browser, discordGrant({ id: "999", email: null }));

    expect(t.db.user.every((u) => !u.steamId)).toBe(true);
    expect(await heldIdentity(browser)).not.toBeNull();
  });
});

describe("Linking Steam from the gate", () => {
  it("lets a user without Steam sign out", async () => {
    const t = createTestAuth();
    await importUsers(t);
    const browser = createBrowser(t.auth);
    await t.signInWithOAuth(browser, discordGrant());

    const response = await browser.post("/sign-out");

    expect(response.status).toBe(200);
    expect(await browser.session()).toBeNull();
  });

  it("sets steamId and the session shows it straight away", async () => {
    const t = createTestAuth();
    await importUsers(t);
    const browser = createBrowser(t.auth);
    await t.signInWithOAuth(browser, discordGrant());
    expect((await browser.session())?.user.steamId ?? null).toBeNull();

    const response = await linkSteam(t, browser);

    expect(response.headers.get("location")).toBe("/");
    expect((await browser.session())?.user.steamId).toBe(STEAM_ID);
  });

  it("names the account that already has the SteamID", async () => {
    const t = createTestAuth();
    await importUsers(t);
    await t.signInWithSteam(createBrowser(t.auth), STEAM_ID, "/", {
      username: "steam-owner",
    });
    const browser = createBrowser(t.auth);
    await t.signInWithOAuth(browser, discordGrant());

    const start = await browser.post("/steam/link", {
      callbackURL: "/",
      errorCallbackURL: "/auth/link-steam",
    });
    const { url } = (await start.json()) as { url: string };
    const response = await browser.get(t.steam.approve(url, STEAM_ID));

    const location = new URL(response.headers.get("location")!, "http://x");
    expect(location.pathname).toBe("/auth/link-steam");
    expect(location.searchParams.get("error")).toBe(
      "account_already_linked_to_different_user",
    );
    expect(location.searchParams.get("username")).toBe("steam-owner");
    expect(
      t.db.user.find((u) => u.id === "user_discord")?.steamId ?? null,
    ).toBeNull();
  });
});

describe("A session without Steam", () => {
  async function signInWithoutSteamLinked() {
    const t = createTestAuth({ deleteOwnedData: async () => ({ ok: true }) });
    await importUsers(t);
    const browser = createBrowser(t.auth);
    await t.signInWithOAuth(browser, discordGrant());
    return { t, browser };
  }

  const refused: [string, string, Record<string, unknown>][] = [
    ["changing the user", "/update-user", { seenTours: ["filters"] }],
    [
      "asking for an email code",
      "/email-otp/request-email-change",
      { newEmail: "new@example.com" },
    ],
    [
      "confirming an email code",
      "/email-otp/change-email",
      { newEmail: "new@example.com", otp: "123456" },
    ],
    [
      "linking Discord",
      "/link-social",
      { provider: "discord", callbackURL: "/account" },
    ],
    ["unlinking Discord", "/unlink-discord", {}],
    ["deleting the account", "/delete-user", {}],
  ];

  it.each(refused)("is refused %s", async (_, path, body) => {
    const { t, browser } = await signInWithoutSteamLinked();

    const response = await browser.post(path, body);

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: "STEAM_REQUIRED" });
    expect(t.db.user.find((u) => u.id === "user_discord")).toMatchObject({
      email: "discord@example.com",
      seenTours: [],
    });
    expect(t.db.account.some((a) => a.userId === "user_discord")).toBe(true);
    expect(t.email.messages).toHaveLength(0);
  });

  it("still reads its own session", async () => {
    const { browser } = await signInWithoutSteamLinked();

    expect((await browser.session())?.user.id).toBe("user_discord");
  });
});
