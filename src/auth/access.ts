import { createRemoteJWKSet } from "jose/jwks/remote";
import { jwtVerify, type JWTVerifyGetKey } from "jose/jwt/verify";

export const ACCESS_TOKEN_HEADER = "cf-access-jwt-assertion";

export type AccessKeys = JWTVerifyGetKey;

export interface AccessExpectation {
  /** The Access application's audience tag. */
  audience: string;
  /** `https://<team>.cloudflareaccess.com` */
  issuer: string;
}

export type AccessResult =
  | { allowed: true; email: string | null }
  | { allowed: false; reason: "missing_token" | "invalid_token" };

/** Checks the Cloudflare Access token that the tunnel adds to every request. */
export async function checkAccess(
  request: Request,
  keys: AccessKeys,
  expected: AccessExpectation,
): Promise<AccessResult> {
  const token = request.headers.get(ACCESS_TOKEN_HEADER);
  if (!token) return { allowed: false, reason: "missing_token" };

  try {
    const { payload } = await jwtVerify(token, keys, {
      audience: expected.audience,
      issuer: expected.issuer,
      algorithms: ["RS256"],
    });
    const email = typeof payload.email === "string" ? payload.email : null;
    return { allowed: true, email };
  } catch {
    return { allowed: false, reason: "invalid_token" };
  }
}

export function accessIssuer(teamDomain: string) {
  return `https://${teamDomain}`;
}

/** Cloudflare's signing keys for the team, fetched and cached by jose. */
export function accessKeysFor(teamDomain: string): AccessKeys {
  return createRemoteJWKSet(
    new URL(`${accessIssuer(teamDomain)}/cdn-cgi/access/certs`),
  );
}
