import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  SignJWT,
  type CryptoKey,
} from "jose";
import { beforeAll, describe, expect, it } from "vitest";

import { ACCESS_TOKEN_HEADER } from "./access";
import { createHostGate, readHostConfig, type HostConfig } from "./host";

const TEAM_DOMAIN = "rcf.cloudflareaccess.com";
const AUDIENCE = "admin-application-aud";
const ADMIN_ORIGIN = "https://admin.rustconveyorfilters.com";

const adminConfig: HostConfig = {
  kind: "admin",
  adminUserIds: ["admin-user"],
  access: { teamDomain: TEAM_DOMAIN, audience: AUDIENCE },
  skipAccess: false,
};

let signingKey: CryptoKey;
let keys: ReturnType<typeof createLocalJWKSet>;

beforeAll(async () => {
  const pair = await generateKeyPair("RS256");
  signingKey = pair.privateKey;
  keys = createLocalJWKSet({
    keys: [{ ...(await exportJWK(pair.publicKey)), kid: "k", alg: "RS256" }],
  });
});

function validToken() {
  return new SignJWT({ email: "owner@example.com" })
    .setProtectedHeader({ alg: "RS256", kid: "k" })
    .setIssuer(`https://${TEAM_DOMAIN}`)
    .setAudience([AUDIENCE])
    .setExpirationTime("5m")
    .sign(signingKey);
}

function request(url: string, token?: string) {
  const headers = new Headers();
  if (token) headers.set(ACCESS_TOKEN_HEADER, token);
  return new Request(url, { headers });
}

describe("reading the host configuration", () => {
  it("is the public host when the admin flag is unset", () => {
    expect(readHostConfig({})).toEqual({ kind: "public" });
    expect(readHostConfig({ ADMIN_MODE: "false" })).toEqual({ kind: "public" });
  });

  it("reads the admin host's Access application and admin list", () => {
    const config = readHostConfig({
      ADMIN_MODE: "true",
      ADMIN_USER_IDS: " user_a , user_b,",
      CF_ACCESS_TEAM_DOMAIN: TEAM_DOMAIN,
      CF_ACCESS_AUD: AUDIENCE,
    });

    expect(config).toEqual({
      kind: "admin",
      adminUserIds: ["user_a", "user_b"],
      access: { teamDomain: TEAM_DOMAIN, audience: AUDIENCE },
      skipAccess: false,
    });
  });

  describe("skipping the Access check", () => {
    const adminEnv = {
      ADMIN_MODE: "true",
      ADMIN_USER_IDS: "user_a",
      CF_ACCESS_TEAM_DOMAIN: TEAM_DOMAIN,
      CF_ACCESS_AUD: AUDIENCE,
      ADMIN_SKIP_ACCESS: "true",
    };

    it.each([undefined, "development", "test"])(
      "is on when asked for with NODE_ENV %s",
      (nodeEnv) => {
        expect(readHostConfig({ ...adminEnv, NODE_ENV: nodeEnv })).toMatchObject(
          { skipAccess: true },
        );
      },
    );

    it("stays off in production", () => {
      expect(
        readHostConfig({ ...adminEnv, NODE_ENV: "production" }),
      ).toMatchObject({ skipAccess: false });
    });

    it("stays off unless asked for", () => {
      expect(
        readHostConfig({ ...adminEnv, ADMIN_SKIP_ACCESS: undefined }),
      ).toMatchObject({ skipAccess: false });
    });
  });

  it.each([
    ["the Access team domain", { CF_ACCESS_TEAM_DOMAIN: "" }],
    ["the Access audience", { CF_ACCESS_AUD: "" }],
    ["any admin user ID", { ADMIN_USER_IDS: " , " }],
  ])("refuses to start the admin host without %s", (_, missing) => {
    expect(() =>
      readHostConfig({
        ADMIN_MODE: "true",
        ADMIN_USER_IDS: "user_a",
        CF_ACCESS_TEAM_DOMAIN: TEAM_DOMAIN,
        CF_ACCESS_AUD: AUDIENCE,
        ...missing,
      }),
    ).toThrow();
  });
});

describe("the public host", () => {
  const gate = createHostGate({ kind: "public" });

  it.each(["/admin", "/admin/", "/admin/users/abc"])(
    "answers %s with 404",
    async (path) => {
      const response = await gate(
        request(`https://rustconveyorfilters.com${path}`),
      );

      expect(response?.status).toBe(404);
    },
  );

  it.each(["/", "/administrator-guide", "/filters", "/api/auth/get-session"])(
    "lets %s through",
    async (path) => {
      const response = await gate(
        request(`https://rustconveyorfilters.com${path}`),
      );

      expect(response).toBeNull();
    },
  );
});

describe("the admin host", () => {
  const gate = () => createHostGate(adminConfig, keys);

  it.each([
    "/admin",
    "/_next/static/chunks/main.js",
    "/favicon.ico",
    "/api/auth/sign-in/steam",
    "/api/auth/steam/callback",
    "/api/trpc/user.list",
  ])("refuses %s without an Access token", async (path) => {
    const response = await gate()(request(`${ADMIN_ORIGIN}${path}`));

    expect(response?.status).toBe(403);
  });

  it("refuses a token that fails the Access check", async () => {
    const response = await gate()(request(`${ADMIN_ORIGIN}/admin`, "forged"));

    expect(response?.status).toBe(403);
  });

  it.each([
    "/admin",
    "/_next/static/chunks/main.js",
    "/api/auth/steam/callback",
  ])("lets %s through with a valid Access token", async (path) => {
    const response = await gate()(
      request(`${ADMIN_ORIGIN}${path}`, await validToken()),
    );

    expect(response).toBeNull();
  });

  it("sends the site root to the admin page", async () => {
    const response = await gate()(
      request(`${ADMIN_ORIGIN}/`, await validToken()),
    );

    expect(response?.status).toBe(307);
    expect(response?.headers.get("location")).toBe("/admin");
  });

  it("lets requests through without a token when the Access check is skipped", async () => {
    const skipping = createHostGate({ ...adminConfig, skipAccess: true }, keys);

    expect(await skipping(request(`${ADMIN_ORIGIN}/admin`))).toBeNull();
    const root = await skipping(request(`${ADMIN_ORIGIN}/`));
    expect(root?.headers.get("location")).toBe("/admin");
  });

  it("answers the container health check without a token", async () => {
    const response = await gate()(request("http://127.0.0.1:3000/api/health"));

    expect(response).toBeNull();
  });
});
