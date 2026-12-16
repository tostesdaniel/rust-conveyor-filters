import { describe, expect, it, vi } from "vitest";

import { resolveWebhookUserId } from "@/lib/paynow/resolve-user";

describe("resolveWebhookUserId", () => {
  it("prefers the paynow_customers row over metadata", () => {
    expect(
      resolveWebhookUserId({
        customerRowUserId: "user_table",
        checkoutMetadata: { userId: "user_table" },
        subscriptionRowUserId: null,
      }),
    ).toBe("user_table");
  });

  it("resolves a first purchase from userId checkout metadata", () => {
    expect(
      resolveWebhookUserId({
        customerRowUserId: null,
        checkoutMetadata: { userId: "user_new", interval: "monthly" },
        subscriptionRowUserId: null,
      }),
    ).toBe("user_new");
  });

  it("resolves an older customer from clerkUserId metadata", () => {
    expect(
      resolveWebhookUserId({
        customerRowUserId: null,
        customerMetadata: { clerkUserId: "user_old" },
        subscriptionRowUserId: null,
      }),
    ).toBe("user_old");
  });

  it("resolves an older checkout from clerkUserId metadata", () => {
    expect(
      resolveWebhookUserId({
        customerRowUserId: null,
        checkoutMetadata: { clerkUserId: "user_old", interval: "yearly" },
        subscriptionRowUserId: null,
      }),
    ).toBe("user_old");
  });

  it("warns and trusts the table when metadata names someone else", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    expect(
      resolveWebhookUserId({
        customerRowUserId: "user_payer",
        checkoutMetadata: { userId: "user_victim" },
        subscriptionRowUserId: null,
      }),
    ).toBe("user_payer");
    expect(warn).toHaveBeenCalledOnce();

    warn.mockRestore();
  });

  it("falls back to the subscription row when there is no customer row or metadata", () => {
    expect(
      resolveWebhookUserId({
        customerRowUserId: null,
        subscriptionRowUserId: "user_renewing",
      }),
    ).toBe("user_renewing");
  });

  it("returns no user when nothing identifies one", () => {
    expect(
      resolveWebhookUserId({
        customerRowUserId: null,
        checkoutMetadata: { interval: "monthly" },
        customerMetadata: {},
        subscriptionRowUserId: null,
      }),
    ).toBeNull();
  });
});
