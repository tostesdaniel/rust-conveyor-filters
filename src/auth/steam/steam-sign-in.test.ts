import {
  createBrowser,
  createTestAuth,
  TEST_BASE_URL,
  TEST_STEAM_API_KEY,
} from "@/auth/testing";
import { describe, expect, it } from "vitest";

const STEAM_ID = "76561198000000001";
const OTHER_STEAM_ID = "76561198000000002";

function profile(persona: string, options: { customUrl?: string } = {}) {
  return {
    personaname: persona,
    avatarfull: `https://avatars.steamstatic.com/${persona.length}_full.jpg`,
    profileurl: options.customUrl
      ? `https://steamcommunity.com/id/${options.customUrl}/`
      : `https://steamcommunity.com/profiles/${STEAM_ID}/`,
  };
}

async function usernameFor(
  player: ReturnType<typeof profile> | undefined,
  t = createTestAuth(),
  steamId = STEAM_ID,
) {
  if (player) t.steam.players.set(steamId, player);
  const browser = createBrowser(t.auth);
  await t.signInWithSteam(browser, steamId);
  return (await browser.session())?.user.username;
}

describe("Steam sign-in", () => {
  it("creates the user and Steam account and signs the browser in", async () => {
    const t = createTestAuth();
    t.steam.players.set(STEAM_ID, {
      personaname: "Rusty Raider",
      avatarfull: "https://avatars.steamstatic.com/abc_full.jpg",
      profileurl: `https://steamcommunity.com/profiles/${STEAM_ID}/`,
    });
    const browser = createBrowser(t.auth);

    const response = await t.signInWithSteam(browser, STEAM_ID, "/my-filters");

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/my-filters");
    const session = await browser.session();
    expect(session?.user).toMatchObject({
      name: "Rusty Raider",
      image: "https://avatars.steamstatic.com/abc_full.jpg",
      steamId: STEAM_ID,
      email: `${STEAM_ID}@steam.placeholder.invalid`,
      emailVerified: false,
      username: "rusty-raider",
      isAdFree: false,
    });
    expect(t.db.account).toEqual([
      expect.objectContaining({
        providerId: "steam",
        accountId: STEAM_ID,
        userId: session?.user.id,
      }),
    ]);
  });

  it("keeps the session for 30 days", async () => {
    const t = createTestAuth();
    const browser = createBrowser(t.auth);

    const response = await t.signInWithSteam(browser, STEAM_ID);

    const sessionCookie = response.headers
      .getSetCookie()
      .find((line) => line.startsWith("better-auth.session_token="));
    expect(sessionCookie).toMatch(/Max-Age=2592000/i);
  });

  it("refreshes the Display name and avatar on the next sign-in and reuses the user", async () => {
    const t = createTestAuth();
    t.steam.players.set(STEAM_ID, profile("Old Name"));
    await t.signInWithSteam(createBrowser(t.auth), STEAM_ID);

    t.steam.players.set(STEAM_ID, {
      ...profile("New Name"),
      avatarfull: "https://avatars.steamstatic.com/new_full.jpg",
    });
    const browser = createBrowser(t.auth);
    await t.signInWithSteam(browser, STEAM_ID);

    expect((await browser.session())?.user).toMatchObject({
      name: "New Name",
      image: "https://avatars.steamstatic.com/new_full.jpg",
      username: "old-name",
    });
    expect(t.db.user).toHaveLength(1);
    expect(t.db.account).toHaveLength(1);
  });

  it("uses the SteamID as a temporary name when the profile lookup fails", async () => {
    const t = createTestAuth();
    t.steam.playerSummaries = "fail";
    const browser = createBrowser(t.auth);

    await t.signInWithSteam(browser, STEAM_ID);

    const user = (await browser.session())?.user;
    expect(user).toMatchObject({ name: STEAM_ID, image: null });
    expect(user?.username).toMatch(/^player-\d{4}$/);
  });

  it("keeps the stored Display name and avatar when the profile lookup fails", async () => {
    const t = createTestAuth();
    t.steam.players.set(STEAM_ID, profile("Rusty Raider"));
    await t.signInWithSteam(createBrowser(t.auth), STEAM_ID);

    t.steam.playerSummaries = "fail";
    const browser = createBrowser(t.auth);
    await t.signInWithSteam(browser, STEAM_ID);

    expect((await browser.session())?.user).toMatchObject({
      name: "Rusty Raider",
      image: profile("Rusty Raider").avatarfull,
    });
  });

  it("sends the Steam Web API key in a header and never in a URL", async () => {
    const t = createTestAuth();
    t.steam.players.set(STEAM_ID, profile("Rusty Raider"));

    await t.signInWithSteam(createBrowser(t.auth), STEAM_ID);

    const summaryRequests = t.steam.requests.filter((r) =>
      r.url.includes("GetPlayerSummaries"),
    );
    expect(summaryRequests).toHaveLength(1);
    expect(summaryRequests[0]!.headers.get("x-webapi-key")).toBe(
      TEST_STEAM_API_KEY,
    );
    for (const request of t.steam.requests) {
      expect(request.url).not.toContain(TEST_STEAM_API_KEY);
    }
  });

  it("ignores a profile the Web API returns for a different SteamID", async () => {
    const t = createTestAuth();
    t.steam.playerSummaries = "wrong-player";
    const browser = createBrowser(t.auth);

    await t.signInWithSteam(browser, STEAM_ID);

    expect((await browser.session())?.user.name).toBe(STEAM_ID);
  });
});

describe("Username generation on first Steam sign-in", () => {
  it("prefers the Steam custom URL over the persona", async () => {
    expect(
      await usernameFor(profile("Rusty Raider", { customUrl: "rustking" })),
    ).toBe("rustking");
  });

  it("strips accents and lowercases the persona", async () => {
    expect(await usernameFor(profile("Ástrid Ñúñez"))).toBe("astrid-nunez");
  });

  it("cuts a long persona to 20 characters", async () => {
    expect(await usernameFor(profile("the quick brown fox jumps over"))).toBe(
      "the-quick-brown-fox",
    );
  });

  it.each([
    ["an all-digit persona", "123456789"],
    ["an empty persona", ""],
    ["a persona with no usable characters", "★彡☆"],
    ["a persona too short to use", "ab"],
  ])("gives player-NNNN for %s", async (_, persona) => {
    expect(await usernameFor(profile(persona))).toMatch(/^player-\d{4}$/);
  });

  it("adds a suffix when the Username is taken", async () => {
    const t = createTestAuth();
    await usernameFor(profile("Rusty Raider"), t, STEAM_ID);

    const second = await usernameFor(
      profile("Rusty Raider"),
      t,
      OTHER_STEAM_ID,
    );

    expect(second).toMatch(/^rusty-raider-\d{4}$/);
  });

  it("never produces a reserved Username", async () => {
    expect(await usernameFor(profile("Admin"))).toMatch(/^admin-\d{4}$/);
  });
});

describe("Steam endpoints", () => {
  it("only starts sign-in on POST", async () => {
    const t = createTestAuth();
    const response = await createBrowser(t.auth).get("/sign-in/steam");
    expect(response.status).toBeGreaterThanOrEqual(400);
  });

  it("rejects a callbackURL on another origin", async () => {
    const t = createTestAuth();
    const response = await createBrowser(t.auth).post("/sign-in/steam", {
      callbackURL: "https://elsewhere.example/steal",
    });

    expect(response.status).toBe(403);
    expect(t.db.verification).toHaveLength(0);
  });

  it("sends Steam back to our callback with the site origin as realm", async () => {
    const t = createTestAuth();
    const loginUrl = new URL(await t.startSteamSignIn(createBrowser(t.auth)));

    expect(`${loginUrl.origin}${loginUrl.pathname}`).toBe(
      "https://steamcommunity.com/openid/login",
    );
    expect(loginUrl.searchParams.get("openid.mode")).toBe("checkid_setup");
    expect(loginUrl.searchParams.get("openid.realm")).toBe(TEST_BASE_URL);
    expect(loginUrl.searchParams.get("openid.return_to")).toMatch(
      new RegExp(`^${TEST_BASE_URL}/api/auth/steam/callback\\?state=[^&]+$`),
    );
  });

  it.each([
    [
      "sign-in",
      (b: ReturnType<typeof createBrowser>) => b.post("/sign-in/steam"),
    ],
    ["link", (b: ReturnType<typeof createBrowser>) => b.post("/steam/link")],
    [
      "callback",
      (b: ReturnType<typeof createBrowser>) => b.get("/steam/callback"),
    ],
  ])("rate limits the %s endpoint", async (_, call) => {
    const t = createTestAuth({ rateLimit: true });
    const browser = createBrowser(t.auth);

    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) statuses.push((await call(browser)).status);

    expect(statuses.slice(0, 10)).not.toContain(429);
    expect(statuses.at(-1)).toBe(429);
  });
});

describe("Steam linking", () => {
  it("links Steam to the signed-in user and takes the Steam Display name", async () => {
    const t = createTestAuth();
    t.steam.players.set(STEAM_ID, profile("Rusty Raider"));
    const browser = createBrowser(t.auth);
    const user = await t.signInWithoutSteam(browser, {
      name: "discord-name",
      email: "player@example.com",
      username: "longtime-player",
    });

    const start = await browser.post("/steam/link", {
      callbackURL: "/settings",
    });
    const { url } = (await start.json()) as { url: string };
    const response = await browser.get(t.steam.approve(url, STEAM_ID));

    expect(response.headers.get("location")).toBe("/settings");
    expect(t.db.account).toEqual([
      expect.objectContaining({
        providerId: "steam",
        accountId: STEAM_ID,
        userId: user.id,
      }),
    ]);
    expect(t.db.user).toEqual([
      expect.objectContaining({
        id: user.id,
        steamId: STEAM_ID,
        name: "Rusty Raider",
        username: "longtime-player",
        email: "player@example.com",
      }),
    ]);
  });

  it("needs a session", async () => {
    const t = createTestAuth();
    const response = await createBrowser(t.auth).post("/steam/link");
    expect(response.status).toBe(401);
  });

  it("refuses a SteamID that belongs to another user", async () => {
    const t = createTestAuth();
    await t.signInWithSteam(createBrowser(t.auth), OTHER_STEAM_ID);
    const browser = createBrowser(t.auth);
    await t.signInWithSteam(browser, STEAM_ID);

    const start = await browser.post("/steam/link", {
      callbackURL: "/settings",
    });
    const { url } = (await start.json()) as { url: string };
    const response = await browser.get(t.steam.approve(url, OTHER_STEAM_ID));

    expect(response.headers.get("location")).toContain(
      "error=account_already_linked_to_different_user",
    );
    expect(t.db.account).toHaveLength(2);
  });

  it("refuses a second SteamID for a user who already has Steam", async () => {
    const t = createTestAuth();
    const browser = createBrowser(t.auth);
    await t.signInWithSteam(browser, STEAM_ID);

    const start = await browser.post("/steam/link", {
      callbackURL: "/settings",
    });
    const { url } = (await start.json()) as { url: string };
    const response = await browser.get(t.steam.approve(url, OTHER_STEAM_ID));

    expect(response.headers.get("location")).toContain(
      "error=steam_already_linked",
    );
    expect(t.db.account).toHaveLength(1);
    expect(t.db.user[0]!.steamId).toBe(STEAM_ID);
  });

  it("refuses a link finished by a different signed-in user", async () => {
    const t = createTestAuth();
    const starter = createBrowser(t.auth);
    await t.signInWithSteam(starter, STEAM_ID);
    const start = await starter.post("/steam/link", {
      callbackURL: "/settings",
    });
    const { url } = (await start.json()) as { url: string };
    const callback = t.steam.approve(url, OTHER_STEAM_ID);

    const other = createBrowser(t.auth);
    await t.signInWithSteam(other, "76561198000000003");
    for (const [name, value] of starter.cookies) {
      if (name.includes("state")) other.cookies.set(name, value);
    }
    const response = await other.get(callback);

    expect(response.headers.get("location")).toContain(
      "error=link_session_mismatch",
    );
    expect(
      t.db.account.filter((a) => a.accountId === OTHER_STEAM_ID),
    ).toHaveLength(0);
  });
});

describe("User fields clients cannot set", () => {
  it.each([
    ["isSubscriber", true],
    ["isDonator", true],
    ["isLegacyDonator", true],
    ["isServerBooster", true],
    ["isAdFree", true],
    ["verifiedType", "official"],
    ["steamId", "76561198999999999"],
    ["role", "admin"],
  ])("rejects %s on update-user", async (field, value) => {
    const t = createTestAuth();
    const browser = createBrowser(t.auth);
    await t.signInWithSteam(browser, STEAM_ID);

    const response = await browser.post("/update-user", { [field]: value });

    expect(response.status).toBe(400);
    expect(t.db.user[0]![field]).not.toBe(value);
  });
});

describe("Public host", () => {
  it("serves no admin routes", async () => {
    const t = createTestAuth();
    const browser = createBrowser(t.auth);
    await t.signInWithSteam(browser, STEAM_ID);

    const response = await browser.get("/admin/list-users");

    expect(response.status).toBe(404);
  });

  it("does not offer email and password sign-in", async () => {
    const t = createTestAuth();
    const response = await createBrowser(t.auth).post("/sign-up/email", {
      email: "someone@example.com",
      password: "a-long-password-123",
      name: "Someone",
    });

    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(t.db.user).toHaveLength(0);
  });
});
