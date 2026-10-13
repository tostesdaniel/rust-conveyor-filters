import {
  createBrowser,
  createTestAuth,
  type Browser,
  type FakeDiscordProfile,
  type TestAuth,
} from "@/auth/testing";
import { beforeEach, describe, expect, it } from "vitest";

const STEAM_ID = "76561198000000001";

let t: TestAuth;

beforeEach(() => {
  t = createTestAuth();
  t.steam.players.set(STEAM_ID, {
    personaname: "Steam Persona",
    avatarfull: "https://avatars.steamstatic.com/persona_full.jpg",
  });
});

async function signInSteamPlayer(username = "steam-player") {
  const browser = createBrowser(t.auth);
  await t.signInWithSteam(browser, STEAM_ID, "/", { username });
  return browser;
}

function storedUser(username: string) {
  return t.db.user.find((row) => row.username === username);
}

async function errorCode(response: Response) {
  return ((await response.json()) as { code?: string }).code;
}

describe("Changing the Username", () => {
  it("moves the user to the new Username", async () => {
    const browser = await signInSteamPlayer();

    const response = await browser.post("/update-user", {
      username: "new-name",
    });

    expect(response.status).toBe(200);
    expect(storedUser("new-name")).toBeDefined();
    expect(storedUser("steam-player")).toBeUndefined();
    expect((await browser.session())?.user.username).toBe("new-name");
  });

  it("refuses a Username another user has", async () => {
    await signInWithoutSteamAs("taken-name");
    const browser = await signInSteamPlayer();

    const response = await browser.post("/update-user", {
      username: "Taken-Name",
    });

    expect(response.status).toBe(400);
    expect(await errorCode(response)).toBe("USERNAME_IS_ALREADY_TAKEN");
    expect(storedUser("steam-player")).toBeDefined();
  });

  it.each([
    ["characters outside the rules", "bad name!"],
    ["a reserved Username", "admin"],
    ["an all-digit Username", "12345678"],
  ])("refuses %s", async (_, username) => {
    const browser = await signInSteamPlayer();

    const response = await browser.post("/update-user", { username });

    expect(response.status).toBe(400);
    expect(await errorCode(response)).toBe("INVALID_USERNAME");
    expect(storedUser("steam-player")).toBeDefined();
  });

  it("refuses a Username that is too short", async () => {
    const browser = await signInSteamPlayer();

    const response = await browser.post("/update-user", { username: "abc" });

    expect(response.status).toBe(400);
    expect(await errorCode(response)).toBe("USERNAME_TOO_SHORT");
  });

  it("refuses to clear the Username", async () => {
    const browser = await signInSteamPlayer();

    const response = await browser.post("/update-user", { username: null });

    expect(response.status).toBe(400);
    expect(storedUser("steam-player")).toBeDefined();
  });
});

describe("The Display name and avatar", () => {
  it.each([
    ["Display name", { name: "Someone Famous" }],
    ["avatar", { image: "https://example.com/me.png" }],
    ["Display name, even with a Username change", {
      username: "new-name",
      name: "Someone Famous",
    }],
  ])("can't be set by the user: %s", async (_, body) => {
    const browser = await signInSteamPlayer();

    const response = await browser.post("/update-user", body);

    expect(response.status).toBe(400);
    expect(storedUser("steam-player")).toMatchObject({
      name: "Steam Persona",
      image: "https://avatars.steamstatic.com/persona_full.jpg",
    });
  });

  it("still lets the user save seen tours", async () => {
    const browser = await signInSteamPlayer();

    const response = await browser.post("/update-user", {
      seenTours: ["my-filters"],
    });

    expect(response.status).toBe(200);
    expect(storedUser("steam-player")?.seenTours).toEqual(["my-filters"]);
  });
});

const DISCORD_ID = "180000000000000001";

function discordProfile(overrides: Partial<FakeDiscordProfile> = {}) {
  return {
    id: DISCORD_ID,
    username: "discorduser",
    global_name: "Discord Name",
    email: "player@gmail.com",
    verified: true,
    avatar: "a1b2c3",
    ...overrides,
  };
}

function discordAccounts() {
  return t.db.account.filter((row) => row.providerId === "discord");
}

describe("The Display name after linking Discord", () => {
  it("stays the Steam name and avatar when the user has Steam", async () => {
    const browser = await signInSteamPlayer();

    await t.linkDiscord(browser, discordProfile());

    expect(storedUser("steam-player")).toMatchObject({
      name: "Steam Persona",
      image: "https://avatars.steamstatic.com/persona_full.jpg",
    });
  });

  it("becomes the Discord name and avatar when the user has no Steam", async () => {
    const browser = await signInWithoutSteamAs("legacy-player");

    await t.linkDiscord(browser, discordProfile());

    expect(storedUser("legacy-player")).toMatchObject({
      name: "Discord Name",
      image: `https://cdn.discordapp.com/avatars/${DISCORD_ID}/a1b2c3.png`,
    });
  });

  it("falls back to the Discord username when there is no global name", async () => {
    const browser = await signInWithoutSteamAs("legacy-player");

    await t.linkDiscord(browser, discordProfile({ global_name: null }));

    expect(storedUser("legacy-player")?.name).toBe("discorduser");
  });
});

describe("Linking Discord", () => {
  it("links the Discord account and returns to settings", async () => {
    const browser = await signInSteamPlayer();
    const userId = storedUser("steam-player")!.id;

    const response = await t.linkDiscord(browser, discordProfile());

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/account");
    expect(discordAccounts()).toEqual([
      expect.objectContaining({
        userId,
        accountId: DISCORD_ID,
        name: "Discord Name",
      }),
    ]);
  });

  it("links a Discord account whose email is unverified or missing", async () => {
    const browser = await signInSteamPlayer();

    const response = await t.linkDiscord(
      browser,
      discordProfile({ email: null, verified: false }),
    );

    expect(response.headers.get("location")).toBe("/account");
    expect(discordAccounts()).toHaveLength(1);
  });

  it("refuses a Discord account another user has linked", async () => {
    const owner = await signInWithoutSteamAs("discord-owner");
    await t.linkDiscord(owner, discordProfile());
    const browser = await signInSteamPlayer();
    const userId = storedUser("steam-player")!.id;

    const response = await t.linkDiscord(browser, discordProfile());

    const location = new URL(response.headers.get("location")!, "http://x");
    expect(location.pathname).toBe("/account");
    expect(location.searchParams.get("error")).toBe(
      "account_already_linked_to_different_user",
    );
    expect(discordAccounts().map((row) => row.userId)).not.toContain(userId);
  });

  it("refuses a second Discord account", async () => {
    const browser = await signInSteamPlayer();
    await t.linkDiscord(browser, discordProfile());

    const response = await t.linkDiscord(
      browser,
      discordProfile({ id: "180000000000000002" }),
    );

    expect(response.status).toBe(400);
    expect(await errorCode(response)).toBe("DISCORD_ALREADY_LINKED");
    expect(discordAccounts()).toHaveLength(1);
  });

  it("does not link Google from settings", async () => {
    const browser = await signInSteamPlayer();

    const response = await browser.post("/link-social", {
      provider: "google",
      callbackURL: "/account",
    });

    expect(response.status).toBe(400);
    expect(await errorCode(response)).toBe("PROVIDER_NOT_LINKABLE");
  });
});

describe("Unlinking Discord", () => {
  it("removes the Discord account and keeps the Steam name and avatar", async () => {
    const browser = await signInSteamPlayer();
    await t.linkDiscord(browser, discordProfile());

    const response = await browser.post("/unlink-discord");

    expect(response.status).toBe(200);
    expect(discordAccounts()).toEqual([]);
    expect(storedUser("steam-player")).toMatchObject({
      name: "Steam Persona",
      image: "https://avatars.steamstatic.com/persona_full.jpg",
    });
  });

  it("puts the Username back as Display name when the user has no Steam", async () => {
    const browser = await signInWithoutSteamAs("legacy-player");
    await t.linkDiscord(browser, discordProfile());

    await browser.post("/unlink-discord");

    expect(storedUser("legacy-player")).toMatchObject({
      name: "legacy-player",
      image: null,
    });
    expect((await browser.session())?.user).toMatchObject({
      name: "legacy-player",
      image: null,
    });
  });

  it("works on a session older than a day", async () => {
    const browser = await signInSteamPlayer();
    await t.linkDiscord(browser, discordProfile());
    for (const session of t.db.session) {
      session.createdAt = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
    }

    const response = await browser.post("/unlink-discord");

    expect(response.status).toBe(200);
    expect(discordAccounts()).toEqual([]);
  });

  it("answers that there is nothing to unlink", async () => {
    const browser = await signInSteamPlayer();

    const response = await browser.post("/unlink-discord");

    expect(response.status).toBe(400);
    expect(await errorCode(response)).toBe("DISCORD_NOT_LINKED");
  });

  it("needs a session", async () => {
    const response = await createBrowser(t.auth).post("/unlink-discord");

    expect(response.status).toBe(401);
  });
});

describe("Unlinking Steam", () => {
  it("is refused", async () => {
    const browser = await signInSteamPlayer();
    await t.linkDiscord(browser, discordProfile());
    const steamAccount = t.db.account.find((row) => row.providerId === "steam")!;

    const response = await browser.post("/unlink-account", {
      accountId: steamAccount.id,
    });

    expect(response.ok).toBe(false);
    expect(t.db.account).toContainEqual(
      expect.objectContaining({ providerId: "steam", accountId: STEAM_ID }),
    );
  });
});

async function signInWithoutSteamAs(username: string): Promise<Browser> {
  const browser = createBrowser(t.auth);
  await t.signInWithoutSteam(browser, {
    name: username,
    email: `${username}@example.com`,
    username,
  });
  return browser;
}
