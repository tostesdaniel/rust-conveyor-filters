import {
  createBrowser,
  createTestAuth,
  type Browser,
  type TestAuth,
} from "@/auth/testing";
import { describe, expect, it, vi } from "vitest";

const EMAIL = "longtime-player@example.com";

async function createImportedUser(
  t: TestAuth,
  fields: { email: string; emailVerified?: boolean; username?: string },
) {
  const context = await t.auth.$context;
  return context.internalAdapter.createUser(
    {
      name: "Longtime Player",
      emailVerified: true,
      username: "longtime-player",
      ...fields,
    },
    { method: "email" },
  );
}

function codeIn(text: string) {
  return /\b(\d{6})\b/.exec(text)?.[1];
}

async function requestSignInCode(t: TestAuth, browser: Browser, email: string) {
  await browser.post("/email-otp/send-verification-otp", {
    email,
    type: "sign-in",
  });
  const message = t.email.messages.findLast((m) => m.to === email);
  return codeIn(message?.text ?? "");
}

describe("Sign-in codes", () => {
  it("emails a code to an imported user's verified email, and the code signs them in", async () => {
    const t = createTestAuth();
    const user = await createImportedUser(t, { email: EMAIL });
    const browser = createBrowser(t.auth);

    const sent = await browser.post("/email-otp/send-verification-otp", {
      email: EMAIL,
      type: "sign-in",
    });

    expect(sent.status).toBe(200);
    expect(t.email.messages).toHaveLength(1);
    const [message] = t.email.messages;
    expect(message!.to).toBe(EMAIL);
    const code = codeIn(message!.text);
    expect(code).toMatch(/^\d{6}$/);

    const signedIn = await browser.post("/sign-in/email-otp", {
      email: EMAIL,
      otp: code,
    });

    expect(signedIn.status).toBe(200);
    expect((await browser.session())?.user.id).toBe(user.id);
  });

  it("sends nothing to an unknown, unverified or placeholder address, and answers the same as for a real one", async () => {
    const t = createTestAuth();
    await createImportedUser(t, { email: EMAIL });
    await createImportedUser(t, {
      email: "unverified@example.com",
      emailVerified: false,
      username: "unverified-player",
    });
    await createImportedUser(t, {
      email: "123456789@discord.placeholder.invalid",
      username: "discord-player",
    });
    const browser = createBrowser(t.auth);

    const answers = [];
    for (const email of [
      EMAIL,
      "nobody@example.com",
      "unverified@example.com",
      "123456789@discord.placeholder.invalid",
    ]) {
      const response = await browser.post("/email-otp/send-verification-otp", {
        email,
        type: "sign-in",
      });
      answers.push({ status: response.status, body: await response.json() });
    }

    expect(t.email.messages.map((m) => m.to)).toEqual([EMAIL]);
    expect(new Set(answers.map((a) => JSON.stringify(a))).size).toBe(1);
  });

  it("never creates an account, even with a valid code for a new address", async () => {
    const t = createTestAuth();
    const code = await t.auth.api.createVerificationOTP({
      body: { email: "newcomer@example.com", type: "sign-in" },
    });
    const browser = createBrowser(t.auth);

    const response = await browser.post("/sign-in/email-otp", {
      email: "newcomer@example.com",
      otp: code,
    });

    expect(response.status).toBe(400);
    expect(t.db.user).toHaveLength(0);
    expect(await browser.session()).toBeNull();
  });

  it("refuses a wrong code", async () => {
    const t = createTestAuth();
    await createImportedUser(t, { email: EMAIL });
    const browser = createBrowser(t.auth);
    const code = await requestSignInCode(t, browser, EMAIL);

    const response = await browser.post("/sign-in/email-otp", {
      email: EMAIL,
      otp: code === "000000" ? "111111" : "000000",
    });

    expect(response.status).toBe(400);
    expect(await browser.session()).toBeNull();
  });

  it("refuses a code after 10 minutes", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      const t = createTestAuth();
      await createImportedUser(t, { email: EMAIL });
      const browser = createBrowser(t.auth);
      const code = await requestSignInCode(t, browser, EMAIL);

      vi.setSystemTime(Date.now() + 10 * 60 * 1000 + 1000);
      const response = await browser.post("/sign-in/email-otp", {
        email: EMAIL,
        otp: code,
      });

      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ code: "OTP_EXPIRED" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("limits each address to 3 codes in 10 minutes, whoever asks and whether or not it has an account", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      const t = createTestAuth();
      await createImportedUser(t, { email: EMAIL });
      await createImportedUser(t, {
        email: "other@example.com",
        username: "other-player",
      });
      const send = (email: string) =>
        createBrowser(t.auth).post("/email-otp/send-verification-otp", {
          email,
          type: "sign-in",
        });

      const statuses = [];
      for (let i = 0; i < 4; i++) statuses.push((await send(EMAIL)).status);
      const unknown = [];
      for (let i = 0; i < 4; i++) {
        unknown.push((await send("nobody@example.com")).status);
      }

      expect(statuses).toEqual([200, 200, 200, 429]);
      expect(unknown).toEqual([200, 200, 200, 429]);
      expect((await send("other@example.com")).status).toBe(200);
      expect(t.email.messages.filter((m) => m.to === EMAIL)).toHaveLength(3);

      vi.setSystemTime(Date.now() + 10 * 60 * 1000 + 1000);
      expect((await send(EMAIL)).status).toBe(200);
    } finally {
      vi.useRealTimers();
    }
  });

  it("refuses a code that was already used", async () => {
    const t = createTestAuth();
    await createImportedUser(t, { email: EMAIL });
    const code = await requestSignInCode(t, createBrowser(t.auth), EMAIL);
    const first = createBrowser(t.auth);
    await first.post("/sign-in/email-otp", { email: EMAIL, otp: code });
    const second = createBrowser(t.auth);

    const response = await second.post("/sign-in/email-otp", {
      email: EMAIL,
      otp: code,
    });

    expect(response.status).toBe(400);
    expect(await second.session()).toBeNull();
  });
});

describe("Codes for anything but signing in or verifying an email", () => {
  it.each(["forget-password", "email-verification"])(
    "sends no %s code",
    async (type) => {
      const t = createTestAuth();
      await createImportedUser(t, { email: EMAIL });

      const response = await createBrowser(t.auth).post(
        "/email-otp/send-verification-otp",
        { email: EMAIL, type },
      );

      expect(response.status).toBe(400);
      expect(t.email.messages).toHaveLength(0);
    },
  );

  it.each([
    "/email-otp/request-password-reset",
    "/email-otp/reset-password",
    "/forget-password/email-otp",
    "/email-otp/verify-email",
  ])("has no %s route", async (path) => {
    const t = createTestAuth();
    await createImportedUser(t, { email: EMAIL });

    const response = await createBrowser(t.auth).post(path, {
      email: EMAIL,
      otp: "123456",
      password: "a-new-password-123",
    });

    expect(response.status).toBe(404);
    expect(t.email.messages).toHaveLength(0);
  });
});

describe("Verification codes", () => {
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
  }

  it("emails a code to the address a signed-in user enters, and the code makes it their verified email", async () => {
    const t = createTestAuth();
    const browser = createBrowser(t.auth);
    await signInSteamPlayer(t, browser);

    const sent = await browser.post("/email-otp/request-email-change", {
      newEmail: "donor@example.com",
    });

    expect(sent.status).toBe(200);
    expect(t.email.messages.map((m) => m.to)).toEqual(["donor@example.com"]);
    const [message] = t.email.messages;
    expect(message!.subject).toMatch(/verification/i);

    const confirmed = await browser.post("/email-otp/change-email", {
      newEmail: "donor@example.com",
      otp: codeIn(message!.text),
    });

    expect(confirmed.status).toBe(200);
    expect((await browser.session())?.user).toMatchObject({
      email: "donor@example.com",
      emailVerified: true,
    });
  });

  it("sends nothing to a placeholder address", async () => {
    const t = createTestAuth();
    const browser = createBrowser(t.auth);
    await signInSteamPlayer(t, browser);

    const response = await browser.post("/email-otp/request-email-change", {
      newEmail: "1234@discord.placeholder.invalid",
    });

    expect(response.status).toBe(400);
    expect(t.email.messages).toHaveLength(0);
  });

  it("counts against the same per-address limit as sign-in codes", async () => {
    const t = createTestAuth();
    const browser = createBrowser(t.auth);
    await signInSteamPlayer(t, browser);

    const statuses = [];
    for (let i = 0; i < 4; i++) {
      const response = await browser.post("/email-otp/request-email-change", {
        newEmail: "donor@example.com",
      });
      statuses.push(response.status);
    }

    expect(statuses).toEqual([200, 200, 200, 429]);
  });

  it("doesn't let signed-out requests use up an address's codes", async () => {
    const t = createTestAuth();
    const stranger = createBrowser(t.auth);
    for (let i = 0; i < 4; i++) {
      await stranger.post("/email-otp/request-email-change", {
        newEmail: "donor@example.com",
      });
    }
    const browser = createBrowser(t.auth);
    await signInSteamPlayer(t, browser);

    const response = await browser.post("/email-otp/request-email-change", {
      newEmail: "donor@example.com",
    });

    expect(response.status).toBe(200);
    expect(t.email.messages.map((m) => m.to)).toEqual(["donor@example.com"]);
  });
});
