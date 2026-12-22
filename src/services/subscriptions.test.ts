import { ClerkAPIResponseError } from "@clerk/nextjs/errors";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PaynowWebhookEnvelope } from "@/lib/paynow/types";

import { handlePaynowSubscriptionEvent } from "./subscriptions";

const mocks = vi.hoisted(() => ({
  set: vi.fn(),
  erase: vi.fn(),
  setSubscriberStatus: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({
  clerkClient: async () => ({
    users: { getUser: async () => ({ externalAccounts: [] }) },
  }),
}));
vi.mock("@/config/paynow", () => ({
  getIntervalForProductId: () => "monthly",
}));
vi.mock("@/services/account-deletion", () => ({
  eraseDeletedAccount: mocks.erase,
}));
vi.mock("@/services/badges", () => ({
  setSubscriberStatus: mocks.setSubscriberStatus,
}));
vi.mock("@/services/discord-bot", () => ({
  addSubscriberRole: vi.fn(),
  removeSubscriberRole: vi.fn(),
}));
vi.mock("@/db", () => ({
  db: {
    query: { paynowCustomers: { findFirst: async () => undefined } },
    insert: () => ({ values: () => ({ onConflictDoUpdate: async () => {} }) }),
    update: () => ({
      set: (values: unknown) => {
        mocks.set(values);
        return { where: async () => {} };
      },
    }),
  },
}));

const envelope = {
  body: {
    id: "sub_1",
    product_id: "prod_1",
    customer: { id: "cus_1", metadata: { clerkUserId: "user_1" } },
  },
} as unknown as PaynowWebhookEnvelope;

describe("handlePaynowSubscriptionEvent", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("leaves benefitsRevoked as it was on a cancellation", async () => {
    await handlePaynowSubscriptionEvent("on_subscription_canceled", envelope);
    expect(mocks.set).toHaveBeenCalledOnce();
    expect(mocks.set.mock.calls[0][0]).not.toHaveProperty("benefitsRevoked");
  });

  it("revokes benefits right away on a refund", async () => {
    await handlePaynowSubscriptionEvent("on_refund", envelope);
    expect(mocks.set.mock.calls[0][0]).toMatchObject({ benefitsRevoked: true });
  });

  it("cancels a subscription paid for after the account was deleted", async () => {
    mocks.setSubscriberStatus.mockRejectedValue(
      new ClerkAPIResponseError("Not found", { data: [], status: 404 }),
    );
    await handlePaynowSubscriptionEvent("on_subscription_activated", envelope);
    expect(mocks.erase).toHaveBeenCalledWith("user_1");
  });

  it("cancels nothing when Clerk is down", async () => {
    mocks.setSubscriberStatus.mockRejectedValue(
      new ClerkAPIResponseError("Unavailable", { data: [], status: 503 }),
    );
    await expect(
      handlePaynowSubscriptionEvent("on_subscription_activated", envelope),
    ).rejects.toThrow();
    expect(mocks.erase).not.toHaveBeenCalled();
  });
});
