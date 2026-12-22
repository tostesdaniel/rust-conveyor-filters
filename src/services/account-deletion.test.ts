import { beforeEach, describe, expect, it, vi } from "vitest";

import { eraseDeletedAccount } from "./account-deletion";

const mocks = vi.hoisted(() => ({
  cancel: vi.fn(),
  getSubscription: vi.fn(),
  deleteOwnedRows: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/data/account-deletion", () => ({
  deleteOwnedRows: mocks.deleteOwnedRows,
}));
vi.mock("@/lib/paynow/client", () => ({
  cancelPaynowSubscription: mocks.cancel,
  getPaynowSubscription: mocks.getSubscription,
}));
vi.mock("@/db", () => {
  const update = () => ({ set: () => ({ where: async () => {} }) });
  return {
    db: {
      select: () => ({
        from: () => ({
          where: async () => [{ paynowSubscriptionId: "sub_1" }],
        }),
      }),
      update,
      transaction: (run: (tx: unknown) => Promise<void>) => run({ update }),
    },
  };
});

describe("eraseDeletedAccount", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.cancel.mockRejectedValue(new Error("PayNow request failed"));
  });

  it("carries on when PayNow already canceled the subscription", async () => {
    mocks.getSubscription.mockResolvedValue({ status: "canceled" });
    await eraseDeletedAccount("user_1");
    expect(mocks.deleteOwnedRows).toHaveBeenCalledOnce();
  });

  it("stops when the subscription is still active", async () => {
    mocks.getSubscription.mockResolvedValue({ status: "active" });
    await expect(eraseDeletedAccount("user_1")).rejects.toThrow(
      "PayNow request failed",
    );
    expect(mocks.deleteOwnedRows).not.toHaveBeenCalled();
  });
});
