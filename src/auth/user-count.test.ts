import { createBrowser, createTestAuth } from "@/auth/testing";
import { describe, expect, it, vi } from "vitest";

const STEAM_ID = "76561198000000001";

function setUp() {
  const onUserCountChange = vi.fn(async () => {});
  const t = createTestAuth({ onUserCountChange });
  return { t, onUserCountChange };
}

describe("User count", () => {
  it("changes when a player creates an account through Steam", async () => {
    const { t, onUserCountChange } = setUp();

    await t.signInWithSteam(createBrowser(t.auth), STEAM_ID);

    expect(t.db.user).toHaveLength(1);
    expect(onUserCountChange).toHaveBeenCalledTimes(1);
  });

  it("does not change when an existing player signs in again", async () => {
    const { t, onUserCountChange } = setUp();
    await t.signInWithSteam(createBrowser(t.auth), STEAM_ID);

    await t.signInWithSteam(createBrowser(t.auth), STEAM_ID);

    expect(onUserCountChange).toHaveBeenCalledTimes(1);
  });

  it("does not change when the player only reaches the welcome screen", async () => {
    const { t, onUserCountChange } = setUp();

    await t.returnFromSteam(createBrowser(t.auth), STEAM_ID);

    expect(onUserCountChange).not.toHaveBeenCalled();
  });

  it("changes when an account is deleted", async () => {
    const { t, onUserCountChange } = setUp();
    const browser = createBrowser(t.auth);
    await t.signInWithSteam(browser, STEAM_ID);
    const session = await browser.session();
    const { internalAdapter } = await t.auth.$context;

    await internalAdapter.deleteUser(session!.user.id);

    expect(t.db.user).toHaveLength(0);
    expect(onUserCountChange).toHaveBeenCalledTimes(2);
  });

  it("still signs the player up when the update fails", async () => {
    const onUserCountChange = vi.fn(async () => {
      throw new Error("Discord is down");
    });
    const t = createTestAuth({ onUserCountChange });
    const browser = createBrowser(t.auth);

    await t.signInWithSteam(browser, STEAM_ID);

    expect(onUserCountChange).toHaveBeenCalledTimes(1);
    expect(await browser.session()).not.toBeNull();
  });
});
