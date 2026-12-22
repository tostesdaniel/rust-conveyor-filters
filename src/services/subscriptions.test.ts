import { ClerkAPIResponseError } from "@clerk/nextjs/errors";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PaynowWebhookEnvelope } from "@/lib/paynow/types";

import { handlePaynowSubscriptionEvent } from "./subscriptions";

const mocks = vi.hoisted(() => ({
  set: vi.fn(),
  upsert: vi.fn(),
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
  getClerkInstance: () => "pk_here",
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
    insert: () => ({ values: () => ({ onConflictDoUpdate: mocks.upsert }) }),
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

function purchase(clerkInstance?: string) {
  return {
    body: {
      id: "order_1",
      type: "subscription_initial",
      subscription_id: "sub_1",
      customer: { id: "cus_1" },
      checkout: {
        metadata: {
          clerkUserId: "user_1",
          ...(clerkInstance && { clerkInstance }),
        },
      },
      lines: [{ product_id: "prod_1" }],
    },
  } as unknown as PaynowWebhookEnvelope;
}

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
    await handlePaynowSubscriptionEvent(
      "on_order_completed",
      purchase("pk_here"),
    );
    expect(mocks.erase).toHaveBeenCalledWith("user_1");
  });

  it.each(["pk_other", undefined])(
    "cancels nothing when the checkout's Clerk instance is %s",
    async (clerkInstance) => {
      mocks.setSubscriberStatus.mockRejectedValue(
        new ClerkAPIResponseError("Not found", { data: [], status: 404 }),
      );
      await expect(
        handlePaynowSubscriptionEvent(
          "on_order_completed",
          purchase(clerkInstance),
        ),
      ).rejects.toThrow("Not found");
      expect(mocks.erase).not.toHaveBeenCalled();
    },
  );

  it("cancels nothing when Clerk is down", async () => {
    mocks.setSubscriberStatus.mockRejectedValue(
      new ClerkAPIResponseError("Unavailable", { data: [], status: 503 }),
    );
    await expect(
      handlePaynowSubscriptionEvent("on_order_completed", purchase("pk_here")),
    ).rejects.toThrow();
    expect(mocks.erase).not.toHaveBeenCalled();
  });

  it.each([
    ["on_order_completed", purchase("pk_here")],
    ["on_subscription_activated", envelope],
  ] as const)("clears an earlier revocation on %s", async (type, event) => {
    await handlePaynowSubscriptionEvent(type, event);
    expect(mocks.upsert.mock.calls[0][0].set).toMatchObject({
      status: "active",
      benefitsRevoked: false,
    });
  });
});
