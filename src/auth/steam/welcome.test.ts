import { createBrowser, createTestAuth, type Browser } from "@/auth/testing";
import { afterEach, describe, expect, it, vi } from "vitest";

const STEAM_ID = "76561198000000001";
const OTHER_STEAM_ID = "76561198000000002";

afterEach(() => {
  vi.useRealTimers();
});

async function heldBrowser(
  t: ReturnType<typeof createTestAuth>,
  steamId = STEAM_ID,
) {
  const browser = createBrowser(t.auth);
  await t.returnFromSteam(browser, steamId);
  return browser;
}

async function createAccount(browser: Browser, username: string) {
  const response = await browser.post("/steam/create-account", { username });
  const body = (await response.json()) as { code?: string };
  return { status: response.status, code: body.code };
}

function rustyRaider(t: ReturnType<typeof createTestAuth>) {
  t.steam.players.set(STEAM_ID, {
    personaname: "Rusty Raider",
    avatarfull: "https://avatars.steamstatic.com/abc_full.jpg",
    profileurl: `https://steamcommunity.com/profiles/${STEAM_ID}/`,
  });
}

describe("First Steam sign-in", () => {
  it("creates no user and sends the browser to the welcome screen", async () => {
    const t = createTestAuth();
    rustyRaider(t);
    const browser = createBrowser(t.auth);

    const response = await t.returnFromSteam(browser, STEAM_ID, "/my-filters");

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/auth/welcome");
    expect(t.db.user).toHaveLength(0);
    expect(t.db.account).toHaveLength(0);
    expect(t.db.session).toHaveLength(0);
    expect(await browser.session()).toBeNull();
    expect(
      [...browser.cookies.keys()].some((name) =>
        name.includes("steam_identity"),
      ),
    ).toBe(true);
  });

  it("shows the Steam name, avatar and a suggested Username on the welcome screen", async () => {
    const t = createTestAuth();
    rustyRaider(t);
    const browser = createBrowser(t.auth);
    await t.returnFromSteam(browser, STEAM_ID);

    const response = await browser.get("/steam/held-identity");

    expect(await response.json()).toEqual({
      name: "Rusty Raider",
      image: "https://avatars.steamstatic.com/abc_full.jpg",
      username: "rusty-raider",
    });
  });
});

describe("I'm new", () => {
  it("creates the user, Steam account and session with the chosen Username", async () => {
    const t = createTestAuth();
    rustyRaider(t);
    const browser = createBrowser(t.auth);
    await t.returnFromSteam(browser, STEAM_ID, "/my-filters");

    const response = await browser.post("/steam/create-account", {
      username: "raider-main",
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ url: "/my-filters" });
    expect((await browser.session())?.user).toMatchObject({
      name: "Rusty Raider",
      image: "https://avatars.steamstatic.com/abc_full.jpg",
      username: "raider-main",
      steamId: STEAM_ID,
      email: `${STEAM_ID}@steam.placeholder.invalid`,
      emailVerified: false,
    });
    expect(t.db.account).toEqual([
      expect.objectContaining({ providerId: "steam", accountId: STEAM_ID }),
    ]);
  });
});

describe("I'm new refuses, creating no user,", () => {
  it("a Username that is taken, whatever its case", async () => {
    const t = createTestAuth();
    await t.signInWithSteam(createBrowser(t.auth), OTHER_STEAM_ID, "/", {
      username: "rusty-raider",
    });
    const browser = await heldBrowser(t);

    expect(await createAccount(browser, "Rusty-Raider")).toEqual({
      status: 400,
      code: "USERNAME_IS_ALREADY_TAKEN",
    });
    expect(t.db.user).toHaveLength(1);
  });

  it.each([
    ["has characters outside the rules", "rusty raider!", "INVALID_USERNAME"],
    ["is all digits", "12345678", "INVALID_USERNAME"],
    ["is reserved", "admin", "INVALID_USERNAME"],
    ["is too short", "abc", "USERNAME_TOO_SHORT"],
    ["is empty", "", "USERNAME_TOO_SHORT"],
    ["is too long", "a".repeat(65), "USERNAME_TOO_LONG"],
  ])("a Username that %s", async (_, username, code) => {
    const t = createTestAuth();
    const browser = await heldBrowser(t);

    expect(await createAccount(browser, username)).toEqual({
      status: 400,
      code,
    });
    expect(t.db.user).toHaveLength(0);
    expect(t.db.account).toHaveLength(0);
  });

  it("a held identity older than 15 minutes", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const t = createTestAuth();
    const browser = await heldBrowser(t);

    vi.setSystemTime(Date.now() + 16 * 60 * 1000);

    expect(await createAccount(browser, "raider-main")).toEqual({
      status: 401,
      code: "STEAM_IDENTITY_EXPIRED",
    });
    expect(await (await browser.get("/steam/held-identity")).json()).toBeNull();
    expect(t.db.user).toHaveLength(0);
  });

  it("a browser with no held identity", async () => {
    const t = createTestAuth();
    await heldBrowser(t);

    expect(await createAccount(createBrowser(t.auth), "raider-main")).toEqual({
      status: 401,
      code: "STEAM_IDENTITY_EXPIRED",
    });
    expect(t.db.user).toHaveLength(0);
  });

  it("a held-identity cookie from another browser that we did not sign", async () => {
    const t = createTestAuth();
    const victim = await heldBrowser(t);
    const [name, value] = [...victim.cookies].find(([cookie]) =>
      cookie.includes("steam_identity"),
    )!;
    const token = decodeURIComponent(value).split(".")[0]!;
    const attacker = createBrowser(t.auth);
    attacker.cookies.set(name, encodeURIComponent(`${token}.forged`));

    expect(await createAccount(attacker, "raider-main")).toEqual({
      status: 401,
      code: "STEAM_IDENTITY_EXPIRED",
    });
    expect(t.db.user).toHaveLength(0);
  });

  it("a SteamID that got an account in the meantime", async () => {
    const t = createTestAuth();
    const first = await heldBrowser(t);
    const second = await heldBrowser(t);
    await createAccount(first, "raider-main");

    expect(await createAccount(second, "raider-alt")).toEqual({
      status: 409,
      code: "STEAM_ACCOUNT_EXISTS",
    });
    expect(t.db.user).toHaveLength(1);
    expect(await second.session()).toBeNull();
  });
});

describe("The held identity", () => {
  it("can't be used again once the account exists", async () => {
    const t = createTestAuth();
    const browser = await heldBrowser(t);
    const cookie = [...browser.cookies].find(([name]) =>
      name.includes("steam_identity"),
    )!;
    await createAccount(browser, "raider-main");

    expect([...browser.cookies.keys()]).not.toContain(cookie[0]);
    browser.cookies.set(...cookie);
    expect(await createAccount(browser, "raider-alt")).toMatchObject({
      status: 401,
    });
    expect(t.db.user).toHaveLength(1);
  });

  it("is kept when a Username is refused, so the player can try another", async () => {
    const t = createTestAuth();
    const browser = await heldBrowser(t);
    await createAccount(browser, "admin");

    expect(await createAccount(browser, "raider-main")).toMatchObject({
      status: 200,
    });
  });
});

describe("Returning Steam user", () => {
  it("skips the welcome screen and signs straight in", async () => {
    const t = createTestAuth();
    await t.signInWithSteam(createBrowser(t.auth), STEAM_ID);
    const browser = createBrowser(t.auth);

    const response = await t.returnFromSteam(browser, STEAM_ID, "/my-filters");

    expect(response.headers.get("location")).toBe("/my-filters");
    expect((await browser.session())?.user.steamId).toBe(STEAM_ID);
    expect(
      [...browser.cookies.keys()].some((name) =>
        name.includes("steam_identity"),
      ),
    ).toBe(false);
  });
});

describe("Username availability check", () => {
  it("says a taken Username is unavailable and a free one is available", async () => {
    const t = createTestAuth();
    await t.signInWithSteam(createBrowser(t.auth), OTHER_STEAM_ID, "/", {
      username: "rusty-raider",
    });
    const browser = await heldBrowser(t);

    const check = async (username: string) =>
      (await browser.post("/is-username-available", { username })).json();

    expect(await check("rusty-raider")).toEqual({ available: false });
    expect(await check("raider-main")).toEqual({ available: true });
  });
});
