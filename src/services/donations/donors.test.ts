import { randomInt, randomUUID } from "node:crypto";
import { createBrowser, createTestAuth } from "@/auth/testing";
import { dbTest, hasTestDatabase, type TestDb } from "@/db/testing";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { eq } from "drizzle-orm";
import { describe, expect } from "vitest";

import { account, donations, session, user, verification } from "@/db/schema";

import { creditEarlierDonations, recordDonation } from "./donors";

function randomSteamId() {
  return `7656119${String(randomInt(1e9)).padStart(10, "0")}`;
}

function donorEmail() {
  return `donor-${randomUUID()}@example.com`;
}

async function insertDonation(
  db: TestDb,
  values: { email: string; userId?: string },
) {
  const [row] = await db
    .insert(donations)
    .values({
      platform: "kofi",
      type: "Donation",
      amount: "5.00",
      currency: "USD",
      transactionId: randomUUID(),
      ...values,
    })
    .returning();
  return row!;
}

async function donationOwner(db: TestDb, id: number) {
  const [row] = await db
    .select({ userId: donations.userId })
    .from(donations)
    .where(eq(donations.id, id));
  return row?.userId ?? null;
}

async function isDonator(db: TestDb, userId: string) {
  const [row] = await db
    .select({ isDonator: user.isDonator })
    .from(user)
    .where(eq(user.id, userId));
  return row?.isDonator;
}

/** Signs a new Steam player in and verifies `email` through the code flow. */
async function verifyEmailAsNewPlayer(db: TestDb, email: string) {
  const t = createTestAuth({
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: { user, session, account, verification },
    }),
    onEmailVerified: async (verified) => {
      await creditEarlierDonations(db, verified);
    },
  });
  const browser = createBrowser(t.auth);
  await t.signInWithSteam(browser, randomSteamId());
  const userId = (await browser.session())!.user.id;

  await browser.post("/email-otp/request-email-change", { newEmail: email });
  const code = /\b(\d{6})\b/.exec(t.email.messages.at(-1)!.text)![1];
  const confirmed = await browser.post("/email-otp/change-email", {
    newEmail: email,
    otp: code,
  });
  expect(confirmed.status).toBe(200);
  return userId;
}

describe.skipIf(!hasTestDatabase)("Verifying an email", () => {
  dbTest(
    "credits earlier unclaimed donations from that email and grants the Donator badge",
    async ({ db }) => {
      const email = donorEmail();
      const earlier = await insertDonation(db, { email: email.toUpperCase() });
      const someoneElses = await insertDonation(db, {
        email,
        userId: "someone-else",
      });
      const unrelated = await insertDonation(db, { email: donorEmail() });

      const userId = await verifyEmailAsNewPlayer(db, email);

      expect(await donationOwner(db, earlier.id)).toBe(userId);
      expect(await donationOwner(db, someoneElses.id)).toBe("someone-else");
      expect(await donationOwner(db, unrelated.id)).toBeNull();
      expect(await isDonator(db, userId)).toBe(true);
    },
  );

  dbTest(
    "leaves the Donator badge alone when there were no earlier donations",
    async ({ db }) => {
      const userId = await verifyEmailAsNewPlayer(db, donorEmail());

      expect(await isDonator(db, userId)).toBe(false);
    },
  );
});

async function insertUser(
  db: TestDb,
  values: { email: string; emailVerified: boolean },
) {
  const id = `user_${randomUUID()}`;
  await db.insert(user).values({ id, name: "Rust Player", ...values });
  return id;
}

function kofiDonation(email: string) {
  return {
    email,
    platform: "kofi" as const,
    type: "Donation" as const,
    amount: "3.00",
    currency: "USD",
    transactionId: randomUUID(),
  };
}

describe.skipIf(!hasTestDatabase)("A webhook donation", () => {
  dbTest(
    "goes to the user whose verified email paid, who gets the Donator badge",
    async ({ db }) => {
      const email = donorEmail();
      const donor = await insertUser(db, { email, emailVerified: true });

      const recorded = await recordDonation(
        db,
        kofiDonation(` ${email.toUpperCase()}`),
      );

      expect(recorded.userId).toBe(donor);
      expect(await isDonator(db, donor)).toBe(true);
    },
  );

  dbTest(
    "is stored with its email and no user when the matching email is unverified",
    async ({ db }) => {
      const email = donorEmail();
      const unverified = await insertUser(db, { email, emailVerified: false });

      const recorded = await recordDonation(db, kofiDonation(email));

      expect(recorded).toMatchObject({ userId: null, email });
      expect(await isDonator(db, unverified)).toBe(false);
    },
  );

  dbTest("never goes to a placeholder email", async ({ db }) => {
    const email = `${randomSteamId()}@steam.placeholder.invalid`;
    const steamPlayer = await insertUser(db, { email, emailVerified: true });

    const recorded = await recordDonation(db, kofiDonation(email));

    expect(recorded.userId).toBeNull();
    expect(await isDonator(db, steamPlayer)).toBe(false);
  });
});
