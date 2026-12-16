import { createAuth } from "@/auth/create-auth";
import { createFakeEmailSender, TEST_BASE_URL } from "@/auth/testing";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { describe, expect, it } from "vitest";

import * as schema from "@/db/schema";

describe("Drizzle schema", () => {
  it("has every table and column the auth instance expects", async () => {
    const auth = createAuth({
      database: drizzleAdapter({} as never, {
        provider: "pg",
        schema: {
          user: schema.user,
          session: schema.session,
          account: schema.account,
          verification: schema.verification,
        },
      }),
      fetch: () => Promise.reject(new Error("no network in this test")),
      baseURL: TEST_BASE_URL,
      secret: "test-secret-that-is-at-least-32-characters-long",
      steamApiKey: "unused",
      emailSender: createFakeEmailSender(),
    });

    const response = await auth.handler(
      new Request(`${TEST_BASE_URL}/api/auth/ok`),
    );

    expect(response.status).toBe(200);
  });
});
