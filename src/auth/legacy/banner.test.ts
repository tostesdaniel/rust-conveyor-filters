import { afterEach, describe, expect, it, vi } from "vitest";

import { legacySignInEndDate, showLegacySignInBanner } from "./banner";

const ENDS_AT = new Date("2027-11-01T00:00:00Z");

afterEach(() => {
  vi.useRealTimers();
});

describe("Legacy sign-in banner", () => {
  it.each([
    ["just over 30 days before the end", "2027-10-01T23:59:59Z", false],
    ["30 days before the end", "2027-10-02T00:00:00Z", true],
    ["the day before the end", "2027-10-31T12:00:00Z", true],
    ["after the end", "2027-11-01T00:00:01Z", false],
  ])("for a signed-out visitor %s: %s", (_, now, shown) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(now));

    expect(showLegacySignInBanner(ENDS_AT, "signed-out")).toBe(shown);
  });

  it("shows to users without Steam and hides from users with Steam", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-10-20T00:00:00Z"));

    expect(showLegacySignInBanner(ENDS_AT, "needs-steam")).toBe(true);
    expect(showLegacySignInBanner(ENDS_AT, "has-steam")).toBe(false);
    expect(showLegacySignInBanner(ENDS_AT, "loading")).toBe(false);
  });

  it("never shows without an end date", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-10-20T00:00:00Z"));

    expect(showLegacySignInBanner(null, "signed-out")).toBe(false);
  });

  it("reads the end date from an ISO date and ignores anything else", () => {
    expect(legacySignInEndDate("2027-11-01")).toEqual(
      new Date("2027-11-01T00:00:00Z"),
    );
    expect(legacySignInEndDate("")).toBeNull();
    expect(legacySignInEndDate(undefined)).toBeNull();
    expect(legacySignInEndDate("next year")).toBeNull();
  });
});
