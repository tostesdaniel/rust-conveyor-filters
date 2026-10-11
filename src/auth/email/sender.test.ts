import { afterEach, describe, expect, it, vi } from "vitest";

import { codeEmail } from "./code-email";
import { emailSenderFromEnv, RESEND_EMAILS_URL } from "./sender";

const message = codeEmail({
  to: "player@example.com",
  code: "482913",
  purpose: "sign-in",
  expiresInMinutes: 10,
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("emailSenderFromEnv", () => {
  it("sends through Resend with the key and from-address from the environment", async () => {
    const fetch = vi.fn(async () => Response.json({ id: "email-id" }));
    vi.stubGlobal("fetch", fetch);
    const sender = emailSenderFromEnv({
      NODE_ENV: "production",
      RESEND_API_KEY: "re_test_key",
      EMAIL_FROM: "Rust Conveyor Filters <codes@mail.example.com>",
    });

    await sender.send(message);

    expect(fetch).toHaveBeenCalledOnce();
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(RESEND_EMAILS_URL);
    expect(new Headers(init.headers).get("authorization")).toBe(
      "Bearer re_test_key",
    );
    expect(JSON.parse(init.body as string)).toEqual({
      from: "Rust Conveyor Filters <codes@mail.example.com>",
      to: ["player@example.com"],
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
  });

  it("fails when Resend refuses the email", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("domain not verified", { status: 403 })),
    );
    const sender = emailSenderFromEnv({
      RESEND_API_KEY: "re_test_key",
      EMAIL_FROM: "codes@mail.example.com",
    });

    await expect(sender.send(message)).rejects.toThrow(/403/);
  });

  it("logs the email, code included, in development when no key is set", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);

    await emailSenderFromEnv({ NODE_ENV: "development" }).send(message);

    expect(fetch).not.toHaveBeenCalled();
    expect(info).toHaveBeenCalledWith(expect.stringContaining("482913"));
    expect(info).toHaveBeenCalledWith(
      expect.stringContaining("player@example.com"),
    );
  });

  it("never logs a code in production without a key", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});

    await expect(
      emailSenderFromEnv({ NODE_ENV: "production" }).send(message),
    ).rejects.toThrow(/RESEND_API_KEY/);
    expect(info).not.toHaveBeenCalled();
  });
});

describe("codeEmail", () => {
  it.each([
    ["sign-in", /sign in/],
    ["verify-email", /verify this email address/],
  ] as const)(
    "gives the %s code, its purpose, its lifetime and an ignore line in text and HTML",
    (purpose, purposeText) => {
      const email = codeEmail({
        to: "player@example.com",
        code: "482913",
        purpose,
        expiresInMinutes: 10,
      });

      for (const body of [email.text, email.html]) {
        expect(body).toContain("482913");
        expect(body).toMatch(purposeText);
        expect(body).toContain("10 minutes");
        expect(body).toContain("you can ignore this email");
      }
    },
  );
});
