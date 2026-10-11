import { describe, expect, it } from "vitest";

import { BadgeType, type Entitlements } from "@/types/badges";
import { badgesFor } from "@/lib/badges";

const none: Entitlements = {
  verifiedType: null,
  isSubscriber: false,
  isDonator: false,
  isLegacyDonator: false,
  isServerBooster: false,
  isAdFree: false,
};

const withFlags = (flags: Partial<Entitlements>): Entitlements => ({
  ...none,
  ...flags,
});

describe("badgesFor", () => {
  it("gives a Server booster the Server Booster badge", () => {
    expect(badgesFor(withFlags({ isServerBooster: true }))).toEqual([
      BadgeType.SERVER_BOOSTER,
    ]);
  });

  it("stacks Server Booster with Supporter", () => {
    expect(
      badgesFor(withFlags({ isServerBooster: true, isSubscriber: true })),
    ).toEqual([BadgeType.SUPPORTER, BadgeType.SERVER_BOOSTER]);
  });

  it("stacks Server Booster with Donator", () => {
    expect(
      badgesFor(withFlags({ isServerBooster: true, isDonator: true })),
    ).toEqual([BadgeType.DONATOR, BadgeType.SERVER_BOOSTER]);
  });

  it("keeps only Supporter for a subscriber who also donated", () => {
    expect(
      badgesFor(withFlags({ isSubscriber: true, isDonator: true })),
    ).toEqual([BadgeType.SUPPORTER]);
  });

  it("gives a legacy donator the Donator badge", () => {
    expect(badgesFor(withFlags({ isLegacyDonator: true }))).toEqual([
      BadgeType.DONATOR,
    ]);
  });

  it("puts the verified badge first", () => {
    expect(
      badgesFor(
        withFlags({
          verifiedType: BadgeType.CONTENT_CREATOR,
          isSubscriber: true,
        }),
      ),
    ).toEqual([BadgeType.CONTENT_CREATOR, BadgeType.SUPPORTER]);
  });

  it("gives no badges to a user with no entitlements", () => {
    expect(badgesFor(none)).toEqual([]);
  });
});
