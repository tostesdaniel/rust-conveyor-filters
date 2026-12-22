import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PaynowWebhookEnvelope } from "@/lib/paynow/types";

import { handlePaynowSubscriptionEvent } from "./subscriptions";

const mocks = vi.hoisted(() => ({ set: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({
  clerkClient: async () => ({
    users: { getUser: async () => ({ externalAccounts: [] }) },
  }),
}));
vi.mock("@/services/badges", () => ({ setSubscriberStatus: vi.fn() }));
vi.mock("@/services/discord-bot", () => ({
  addSubscriberRole: vi.fn(),
  removeSubscriberRole: vi.fn(),
}));
vi.mock("@/db", () => ({
  db: {
    query: { paynowCustomers: { findFirst: async () => undefined } },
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
    customer: { id: "cus_1", metadata: { clerkUserId: "user_1" } },
  },
} as unknown as PaynowWebhookEnvelope;

describe("handlePaynowSubscriptionEvent", () => {
  beforeEach(() => {
    mocks.set.mockClear();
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
});
