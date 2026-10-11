import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  SignJWT,
  type CryptoKey,
} from "jose";
import { beforeAll, describe, expect, it } from "vitest";

import { ACCESS_TOKEN_HEADER, checkAccess } from "./access";

const TEAM_ISSUER = "https://rcf.cloudflareaccess.com";
const AUDIENCE = "a1b2c3d4e5f6-admin-application-aud";
const expected = { audience: AUDIENCE, issuer: TEAM_ISSUER };

let signingKey: CryptoKey;
let otherKey: CryptoKey;
let keys: ReturnType<typeof createLocalJWKSet>;

beforeAll(async () => {
  const pair = await generateKeyPair("RS256");
  const other = await generateKeyPair("RS256");
  signingKey = pair.privateKey;
  otherKey = other.privateKey;
  keys = createLocalJWKSet({
    keys: [
      { ...(await exportJWK(pair.publicKey)), kid: "access-key", alg: "RS256" },
    ],
  });
});

interface TokenOptions {
  audience?: string[];
  issuer?: string;
  expiresAt?: Date;
  key?: CryptoKey;
}

function accessToken(options: TokenOptions = {}) {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ email: "owner@example.com", type: "app" })
    .setProtectedHeader({ alg: "RS256", kid: "access-key" })
    .setSubject("access-user-id")
    .setIssuer(options.issuer ?? TEAM_ISSUER)
    .setAudience(options.audience ?? [AUDIENCE])
    .setIssuedAt(now - 60)
    .setExpirationTime(
      options.expiresAt
        ? Math.floor(options.expiresAt.getTime() / 1000)
        : now + 600,
    )
    .sign(options.key ?? signingKey);
}

function requestWith(token?: string) {
  const headers = new Headers();
  if (token !== undefined) headers.set(ACCESS_TOKEN_HEADER, token);
  return new Request("https://admin.rustconveyorfilters.com/admin", {
    headers,
  });
}

describe("Cloudflare Access check", () => {
  it("denies a request with no token", async () => {
    const result = await checkAccess(requestWith(), keys, expected);

    expect(result).toEqual({ allowed: false, reason: "missing_token" });
  });

  it("denies a malformed token", async () => {
    const result = await checkAccess(requestWith("not.a.jwt"), keys, expected);

    expect(result).toEqual({ allowed: false, reason: "invalid_token" });
  });

  it("denies a token for another Access application", async () => {
    const token = await accessToken({ audience: ["another-application-aud"] });

    const result = await checkAccess(requestWith(token), keys, expected);

    expect(result).toEqual({ allowed: false, reason: "invalid_token" });
  });

  it("denies a token from another Access team", async () => {
    const token = await accessToken({
      issuer: "https://other.cloudflareaccess.com",
    });

    const result = await checkAccess(requestWith(token), keys, expected);

    expect(result).toEqual({ allowed: false, reason: "invalid_token" });
  });

  it("denies an expired token", async () => {
    const token = await accessToken({
      expiresAt: new Date(Date.now() - 60_000),
    });

    const result = await checkAccess(requestWith(token), keys, expected);

    expect(result).toEqual({ allowed: false, reason: "invalid_token" });
  });

  it("denies a token signed by a key Cloudflare doesn't publish", async () => {
    const token = await accessToken({ key: otherKey });

    const result = await checkAccess(requestWith(token), keys, expected);

    expect(result).toEqual({ allowed: false, reason: "invalid_token" });
  });

  it("allows a valid token and reports who it was issued to", async () => {
    const token = await accessToken();

    const result = await checkAccess(requestWith(token), keys, expected);

    expect(result).toEqual({ allowed: true, email: "owner@example.com" });
  });
});
