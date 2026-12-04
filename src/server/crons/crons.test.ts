import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  captureException: vi.fn(),
  tick: undefined as (() => Promise<void>) | undefined,
  processPendingBatch: vi.fn(),
  revokeExpiredSubscriptions: vi.fn(),
  syncServerBoosters: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@sentry/nextjs", () => ({
  captureException: mocks.captureException,
}));
vi.mock("croner", () => ({
  Cron: class {
    constructor(_schedule: string, _opts: unknown, fn: () => Promise<void>) {
      mocks.tick = fn;
    }
    nextRun() {
      return null;
    }
  },
}));
vi.mock("@clerk/nextjs/server", () => ({ clerkClient: async () => ({}) }));
vi.mock("@/services/ai-categorize", () => ({
  processPendingBatch: mocks.processPendingBatch,
}));
vi.mock("@/services/subscriptions", () => ({
  revokeExpiredSubscriptions: mocks.revokeExpiredSubscriptions,
}));
vi.mock("@/services/server-boosters", () => ({
  syncServerBoosters: mocks.syncServerBoosters,
}));

describe("cron failures", () => {
  const error = new Error("boom");

  beforeEach(() => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("GROQ_API_KEY", "test");
    vi.stubEnv("DISCORD_TOKEN", "test");
    mocks.captureException.mockClear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("reports ai-categorize errors tagged with the cron name", async () => {
    mocks.processPendingBatch.mockRejectedValue(error);
    const { startAiCategorizeCron } = await import("./ai-categorize");
    startAiCategorizeCron();
    await mocks.tick!();
    expect(mocks.captureException).toHaveBeenCalledWith(error, {
      tags: { cron: "ai-categorize" },
    });
  });

  it("reports revoke-expired-subscriptions errors tagged with the cron name", async () => {
    mocks.revokeExpiredSubscriptions.mockRejectedValue(error);
    const { startRevokeExpiredSubscriptionsCron } = await import(
      "./revoke-expired-subscriptions"
    );
    startRevokeExpiredSubscriptionsCron();
    await mocks.tick!();
    expect(mocks.captureException).toHaveBeenCalledWith(error, {
      tags: { cron: "revoke-expired-subscriptions" },
    });
  });

  it("reports sync-server-boosters errors tagged with the cron name", async () => {
    mocks.syncServerBoosters.mockRejectedValue(error);
    const { startSyncServerBoostersCron } = await import(
      "./sync-server-boosters"
    );
    startSyncServerBoostersCron();
    await mocks.tick!();
    expect(mocks.captureException).toHaveBeenCalledWith(error, {
      tags: { cron: "sync-server-boosters" },
    });
  });
});
