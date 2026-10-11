import { createHash, randomBytes } from "node:crypto";
import type { GenericEndpointContext } from "better-auth";
import * as z from "zod";

const HELD_IDENTITY_COOKIE = "steam_identity";
const HELD_IDENTITY_SECONDS = 15 * 60;

const heldIdentitySchema = z.object({
  steamId: z.string(),
  name: z.string(),
  image: z.string().nullable(),
  username: z.string(),
  callbackURL: z.string(),
});

/** A verified Steam identity that has no user yet. */
export type HeldIdentity = z.infer<typeof heldIdentitySchema>;

function identifierFor(token: string) {
  return `steam-held:${createHash("sha256").update(token).digest("hex")}`;
}

function heldCookie(c: GenericEndpointContext) {
  return c.context.createAuthCookie(HELD_IDENTITY_COOKIE, {
    maxAge: HELD_IDENTITY_SECONDS,
  });
}

export async function holdIdentity(
  c: GenericEndpointContext,
  identity: HeldIdentity,
) {
  const token = randomBytes(32).toString("base64url");
  await c.context.internalAdapter.createVerificationValue({
    identifier: identifierFor(token),
    value: JSON.stringify(identity),
    expiresAt: new Date(Date.now() + HELD_IDENTITY_SECONDS * 1000),
  });
  const cookie = heldCookie(c);
  await c.setSignedCookie(
    cookie.name,
    token,
    c.context.secret,
    cookie.attributes,
  );
}

async function heldToken(c: GenericEndpointContext) {
  const token = await c.getSignedCookie(heldCookie(c).name, c.context.secret);
  return typeof token === "string" && token ? token : null;
}

/** The identity behind this browser's held-identity cookie, or null when missing or expired. */
export async function readHeldIdentity(c: GenericEndpointContext) {
  const token = await heldToken(c);
  if (!token) return null;
  const row = await c.context.internalAdapter.findVerificationValue(
    identifierFor(token),
  );
  if (!row || row.expiresAt < new Date()) return null;
  const parsed = heldIdentitySchema.safeParse(safeJson(row.value));
  return parsed.success ? parsed.data : null;
}

/** Deletes the held identity and its cookie, so it can't be used again. */
export async function releaseHeldIdentity(c: GenericEndpointContext) {
  const token = await heldToken(c);
  if (token) {
    await c.context.internalAdapter.deleteVerificationByIdentifier(
      identifierFor(token),
    );
  }
  const cookie = heldCookie(c);
  c.setCookie(cookie.name, "", { ...cookie.attributes, maxAge: 0 });
}

function safeJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}
