import {
  createBrowser,
  createTestAuth,
  type Browser,
  type TestAuth,
} from "@/auth/testing";
import { describe, expect, it, vi } from "vitest";

const STEAM_PLACEHOLDER = "76561198000000001@steam.placeholder.invalid";

async function signInSteamPlayer(t: TestAuth, browser: Browser) {
  const user = await t.signInWithoutSteam(browser, {
    name: "Steam Player",
    email: STEAM_PLACEHOLDER,
  });
  const context = await t.auth.$context;
  await context.internalAdapter.updateUser(user.id, {
    emailVerified: false,
    steamId: "76561198000000001",
  });
  return user;
}

function codeIn(text: string) {
  return /\b(\d{6})\b/.exec(text)?.[1];
}

function setUp() {
  const verified = vi.fn(async (_user: { id: string; email: string }) => {});
  const t = createTestAuth({ onEmailVerified: verified });
  return { t, verified };
}

async function requestCode(t: TestAuth, browser: Browser, newEmail: string) {
  const response = await browser.post("/email-otp/request-email-change", {
    newEmail,
  });
  const message = t.email.messages.findLast((m) => m.to === newEmail);
  return { response, code: codeIn(message?.text ?? "") };
}

describe("Adding a verified email", () => {
  it("emails a code to the address the player enters", async () => {
    const { t } = setUp();
    const browser = createBrowser(t.auth);
    await signInSteamPlayer(t, browser);

    const { response, code } = await requestCode(
      t,
      browser,
      "donor@example.com",
    );

    expect(response.status).toBe(200);
    expect(t.email.messages.map((m) => m.to)).toEqual(["donor@example.com"]);
    expect(code).toMatch(/^\d{6}$/);
  });

  it("makes the confirmed address the player's verified email and reports it", async () => {
    const { t, verified } = setUp();
    const browser = createBrowser(t.auth);
    const player = await signInSteamPlayer(t, browser);
    const { code } = await requestCode(t, browser, "donor@example.com");

    const confirmed = await browser.post("/email-otp/change-email", {
      newEmail: "donor@example.com",
      otp: code,
    });

    expect(confirmed.status).toBe(200);
    expect(t.db.user.find((u) => u.id === player.id)).toMatchObject({
      email: "donor@example.com",
      emailVerified: true,
    });
    expect(verified).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ id: player.id, email: "donor@example.com" }),
    );
  });

  it.each([
    ["a wrong code", 0],
    ["an expired code", 10 * 60 * 1000 + 1000],
  ])("changes nothing for %s", async (_case, delayMs) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      const { t, verified } = setUp();
      const browser = createBrowser(t.auth);
      const player = await signInSteamPlayer(t, browser);
      const { code } = await requestCode(t, browser, "donor@example.com");
      const sent = delayMs ? code : code === "000000" ? "111111" : "000000";

      vi.setSystemTime(Date.now() + delayMs);
      const response = await browser.post("/email-otp/change-email", {
        newEmail: "donor@example.com",
        otp: sent,
      });

      expect(response.status).toBe(400);
      expect(t.db.user.find((u) => u.id === player.id)).toMatchObject({
        email: STEAM_PLACEHOLDER,
        emailVerified: false,
      });
      expect(verified).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("refuses an address that belongs to another account, without sending a code", async () => {
    const t = createTestAuth();
    await t.signInWithoutSteam(createBrowser(t.auth), {
      name: "Owner",
      email: "taken@example.com",
      username: "owner",
    });
    const browser = createBrowser(t.auth);
    await signInSteamPlayer(t, browser);

    const response = await browser.post("/email-otp/request-email-change", {
      newEmail: "Taken@Example.com",
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      code: "EMAIL_BELONGS_TO_ANOTHER_ACCOUNT",
    });
    expect(t.email.messages).toHaveLength(0);
  });

  it("never offers a placeholder address for donation matching", async () => {
    const { t, verified } = setUp();
    const newcomer = createBrowser(t.auth);
    await t.signInWithSteam(newcomer, "76561198000000002");
    const browser = createBrowser(t.auth);
    await signInSteamPlayer(t, browser);

    const response = await browser.post("/email-otp/request-email-change", {
      newEmail: "76561198000000003@steam.placeholder.invalid",
    });

    expect(response.status).toBe(400);
    expect(t.email.messages).toHaveLength(0);
    expect(verified).not.toHaveBeenCalled();
  });
});

describe("Verifying the email an imported account already has", () => {
  const IMPORTED_EMAIL = "imported@example.com";

  async function signInImportedPlayer(t: TestAuth, browser: Browser) {
    const user = await t.signInWithoutSteam(browser, {
      name: "Imported Player",
      email: IMPORTED_EMAIL,
    });
    const context = await t.auth.$context;
    await context.internalAdapter.updateUser(user.id, {
      emailVerified: false,
      steamId: "76561198000000004",
    });
    return user;
  }

  it("sends a code to that address and marks it verified once confirmed", async () => {
    const { t, verified } = setUp();
    const browser = createBrowser(t.auth);
    const player = await signInImportedPlayer(t, browser);

    const { response, code } = await requestCode(t, browser, IMPORTED_EMAIL);
    expect(response.status).toBe(200);
    expect(code).toMatch(/^\d{6}$/);

    const confirmed = await browser.post("/email-otp/change-email", {
      newEmail: IMPORTED_EMAIL,
      otp: code,
    });

    expect(confirmed.status).toBe(200);
    expect(t.db.user.find((u) => u.id === player.id)).toMatchObject({
      email: IMPORTED_EMAIL,
      emailVerified: true,
    });
    expect(verified).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ id: player.id, email: IMPORTED_EMAIL }),
    );
    expect((await browser.session())?.user.emailVerified).toBe(true);
  });

  it("changes nothing for a wrong code", async () => {
    const { t, verified } = setUp();
    const browser = createBrowser(t.auth);
    const player = await signInImportedPlayer(t, browser);
    const { code } = await requestCode(t, browser, IMPORTED_EMAIL);

    const response = await browser.post("/email-otp/change-email", {
      newEmail: IMPORTED_EMAIL,
      otp: code === "000000" ? "111111" : "000000",
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "INVALID_OTP" });
    expect(t.db.user.find((u) => u.id === player.id)).toMatchObject({
      emailVerified: false,
    });
    expect(verified).not.toHaveBeenCalled();
  });

  it("tells a player whose email is already verified, without sending a code", async () => {
    const t = createTestAuth();
    const browser = createBrowser(t.auth);
    const player = await t.signInWithoutSteam(browser, {
      name: "Verified Player",
      email: IMPORTED_EMAIL,
    });
    const context = await t.auth.$context;
    await context.internalAdapter.updateUser(player.id, {
      steamId: "76561198000000004",
    });

    const response = await browser.post("/email-otp/request-email-change", {
      newEmail: IMPORTED_EMAIL,
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      code: "EMAIL_ALREADY_VERIFIED",
    });
    expect(t.email.messages).toHaveLength(0);
  });
});
