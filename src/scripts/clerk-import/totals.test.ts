import { describe, expect, it } from "vitest";

import {
  clerkDiscordUser,
  clerkGoogleUser,
  clerkUser,
  discordAccount,
  googleAccount,
} from "./fixtures";
import { planUserImport } from "./plan";
import { addToTotals, emptyTotals, formatTotals } from "./totals";

describe("import totals", () => {
  it("counts users by sign-in path and flag, as the census does", () => {
    const totals = emptyTotals();
    for (const record of [
      clerkGoogleUser({ public_metadata: { isSubscriber: true } }),
      clerkGoogleUser({
        public_metadata: { isDonator: true, paynowCustomerId: "cus_1" },
      }),
      clerkDiscordUser({
        public_metadata: { isServerBooster: true, verifiedType: "official" },
      }),
      clerkUser({ external_accounts: [googleAccount(), discordAccount()] }),
      clerkUser({ public_metadata: { isLegacyDonator: true, isAdFree: true } }),
      clerkUser({ password_enabled: false }),
    ]) {
      addToTotals(totals, planUserImport(record));
    }

    expect(totals).toEqual({
      users: 6,
      googleWithoutDiscord: 2,
      withDiscord: 2,
      passwordOnly: 1,
      emailCodeOnly: 1,
      subscribers: 1,
      donators: 1,
      legacyDonators: 1,
      serverBoosters: 1,
      adFree: 1,
      verifiedBadges: 1,
      paynowCustomers: 1,
    });
  });

  it("lays the totals out one per line with aligned numbers", () => {
    const totals = {
      ...emptyTotals(),
      users: 12910,
      googleWithoutDiscord: 8262,
    };

    const lines = formatTotals(totals).split("\n");

    expect(lines[0]).toMatch(/^Users\s+12,910$/);
    expect(lines[1]).toMatch(/^ {2}Google without Discord\s+8,262$/);
    expect(new Set(lines.map((line) => line.length)).size).toBe(1);
  });
});
