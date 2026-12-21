import { beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "./route";

const mocks = vi.hoisted(() => ({
  erase: vi.fn(),
  updateCount: vi.fn(),
  verify: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: async () => ({ get: () => "header" }),
}));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));
vi.mock("svix", () => ({
  Webhook: class {
    verify = mocks.verify;
  },
}));
vi.mock("@/services/account-deletion", () => ({
  eraseDeletedAccount: mocks.erase,
}));
vi.mock("@/services/discord-bot", () => ({
  updateUserCountChannel: mocks.updateCount,
}));

function send(type: string) {
  return POST(
    new Request("https://example.com", {
      method: "POST",
      body: JSON.stringify({ type, data: { id: "user_1" } }),
    }),
  );
}

describe("Clerk user webhook", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("DISCORD_WEBHOOK_SECRET", "test");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("erases the data of a deleted account", async () => {
    expect((await send("user.deleted")).status).toBe(200);
    expect(mocks.erase).toHaveBeenCalledWith("user_1");
  });

  it("asks Clerk to retry when erasure fails", async () => {
    mocks.erase.mockRejectedValue(new Error("db down"));
    expect((await send("user.deleted")).status).toBe(500);
  });

  it("erases nothing when an account is created", async () => {
    await send("user.created");
    expect(mocks.erase).not.toHaveBeenCalled();
  });

  it("erases nothing when the signature is wrong", async () => {
    mocks.verify.mockImplementation(() => {
      throw new Error("bad signature");
    });
    expect((await send("user.deleted")).status).toBe(400);
    expect(mocks.erase).not.toHaveBeenCalled();
  });
});
