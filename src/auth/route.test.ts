import { createAuthRouteHandlers, isAuthRouteEnabled } from "@/auth/route";
import { createTestAuth, TEST_BASE_URL } from "@/auth/testing";
import { describe, expect, it } from "vitest";

describe("Auth route", () => {
  it("returns 404 in production while the production flag is off", async () => {
    const t = createTestAuth();
    const handlers = createAuthRouteHandlers(
      isAuthRouteEnabled("production", false),
      async () => t.auth.handler,
    );

    const get = await handlers.GET(new Request(`${TEST_BASE_URL}/api/auth/ok`));
    const post = await handlers.POST(
      new Request(`${TEST_BASE_URL}/api/auth/sign-in/steam`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      }),
    );

    expect(get.status).toBe(404);
    expect(post.status).toBe(404);
  });

  it.each([
    ["production with the flag on", "production", true],
    ["a local server", "local", false],
    ["a preview deploy", "preview", false],
  ])(
    "serves the auth handler on %s",
    async (_, deployEnv, liveInProduction) => {
      const t = createTestAuth();
      const handlers = createAuthRouteHandlers(
        isAuthRouteEnabled(deployEnv, liveInProduction),
        async () => t.auth.handler,
      );

      const response = await handlers.GET(
        new Request(`${TEST_BASE_URL}/api/auth/ok`),
      );

      expect(response.status).toBe(200);
    },
  );
});
