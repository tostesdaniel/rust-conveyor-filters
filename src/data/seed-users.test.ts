import { randomUUID } from "node:crypto";
import { dbTest, hasTestDatabase } from "@/db/testing";
import { eq } from "drizzle-orm";
import { describe, expect } from "vitest";

import { user } from "@/db/schema";

import { findOrCreateSeedUsers, type SeedUser } from "./seed-users";

function seedUser(overrides: Partial<SeedUser> = {}): SeedUser {
  const username = `seed-${randomUUID().slice(0, 8)}`;
  return {
    username,
    email: `${username}@rcf.example`,
    displayName: "Seed Player",
    password: "unused-password",
    ...overrides,
  };
}

describe.skipIf(!hasTestDatabase)("findOrCreateSeedUsers", () => {
  dbTest("creates a missing user with its badge", async ({ db }) => {
    const wanted = seedUser({ verifiedType: "official" });

    const [result] = await findOrCreateSeedUsers(db, [wanted]);

    expect(result).toMatchObject({ username: wanted.username, created: true });
    const [row] = await db.select().from(user).where(eq(user.id, result!.id));
    expect(row).toMatchObject({
      username: wanted.username,
      name: "Seed Player",
      email: wanted.email,
      verifiedType: "official",
    });
  });

  dbTest("finds an existing user by Username instead of creating one", async ({ db }) => {
    const wanted = seedUser();
    const existingId = `user_${randomUUID()}`;
    await db.insert(user).values({
      id: existingId,
      name: "Already Here",
      email: `${existingId}@example.com`,
      username: wanted.username,
    });

    const [result] = await findOrCreateSeedUsers(db, [wanted]);

    expect(result).toEqual({
      username: wanted.username,
      id: existingId,
      created: false,
    });
    const rows = await db
      .select()
      .from(user)
      .where(eq(user.username, wanted.username));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.name).toBe("Already Here");
  });

  dbTest("leaves other users alone", async ({ db }) => {
    const otherId = `user_${randomUUID()}`;
    await db.insert(user).values({
      id: otherId,
      name: "Bystander",
      email: `${otherId}@example.com`,
    });

    await findOrCreateSeedUsers(db, [seedUser()]);

    const rows = await db.select().from(user).where(eq(user.id, otherId));
    expect(rows).toHaveLength(1);
  });
});
