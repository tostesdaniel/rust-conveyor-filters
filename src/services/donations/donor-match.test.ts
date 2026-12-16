import { describe, expect, it } from "vitest";

import { matchDonor } from "./donor-match";

describe("matchDonor", () => {
  it("matches the user whose verified email is the payer email, ignoring case and spaces", () => {
    expect(
      matchDonor(" Donor@Example.com ", [
        { id: "someone-else", email: "other@example.com", emailVerified: true },
        { id: "donor", email: "donor@example.com", emailVerified: true },
      ]),
    ).toBe("donor");
  });

  it("ignores a user whose email is not verified", () => {
    expect(
      matchDonor("donor@example.com", [
        { id: "donor", email: "donor@example.com", emailVerified: false },
      ]),
    ).toBeNull();
  });

  it("ignores placeholder emails, even when marked verified", () => {
    expect(
      matchDonor("76561198000000001@steam.placeholder.invalid", [
        {
          id: "steam-player",
          email: "76561198000000001@steam.placeholder.invalid",
          emailVerified: true,
        },
      ]),
    ).toBeNull();
  });

  it("returns none when no user has the payer email", () => {
    expect(
      matchDonor("donor@example.com", [
        { id: "other", email: "other@example.com", emailVerified: true },
      ]),
    ).toBeNull();
  });

  it("returns none for an empty payer email", () => {
    expect(
      matchDonor("", [{ id: "blank", email: "", emailVerified: true }]),
    ).toBeNull();
  });
});
