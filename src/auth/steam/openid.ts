export const OPENID_NS = "http://specs.openid.net/auth/2.0";
export const STEAM_OPENID_ENDPOINT = "https://steamcommunity.com/openid/login";
export const STEAM_CLAIMED_ID_PREFIX = "https://steamcommunity.com/openid/id/";
export const STEAM_PLAYER_SUMMARIES_URL =
  "https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/";

const IDENTIFIER_SELECT = `${OPENID_NS}/identifier_select`;
const CLAIMED_ID_PATTERN =
  /^https:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/;
const REQUIRED_SIGNED_FIELDS = [
  "op_endpoint",
  "claimed_id",
  "identity",
  "return_to",
  "response_nonce",
  "assoc_handle",
];
const NONCE_MAX_AGE_MS = 5 * 60 * 1000;

export function buildSteamLoginUrl(returnTo: string) {
  const url = new URL(STEAM_OPENID_ENDPOINT);
  url.searchParams.set("openid.ns", OPENID_NS);
  url.searchParams.set("openid.mode", "checkid_setup");
  url.searchParams.set("openid.return_to", returnTo);
  url.searchParams.set("openid.realm", new URL(returnTo).origin);
  url.searchParams.set("openid.identity", IDENTIFIER_SELECT);
  url.searchParams.set("openid.claimed_id", IDENTIFIER_SELECT);
  return url.toString();
}

export type AssertionFailure =
  | "duplicate_parameter"
  | "invalid_assertion"
  | "return_to_mismatch"
  | "invalid_claimed_id"
  | "missing_signed_field"
  | "stale_nonce"
  | "steam_rejected_assertion"
  | "steam_unavailable"
  | "replayed_nonce";

export type AssertionResult =
  | { ok: true; steamId: string }
  | { ok: false; error: AssertionFailure };

export interface VerifyAssertionOptions {
  params: URLSearchParams;
  expectedReturnTo: string;
  fetch: typeof fetch;
  timeoutMs: number;
  /** Resolves false when the nonce was already used. */
  reserveNonce: (nonce: string) => Promise<boolean>;
  now?: Date;
}

export async function verifySteamAssertion({
  params,
  expectedReturnTo,
  fetch,
  timeoutMs,
  reserveNonce,
  now = new Date(),
}: VerifyAssertionOptions): Promise<AssertionResult> {
  const fields = new Map<string, string>();
  for (const [key, value] of params) {
    if (!key.startsWith("openid.")) continue;
    if (fields.has(key)) return fail("duplicate_parameter");
    fields.set(key, value);
  }
  const field = (name: string) => fields.get(`openid.${name}`);

  if (
    field("ns") !== OPENID_NS ||
    field("mode") !== "id_res" ||
    field("op_endpoint") !== STEAM_OPENID_ENDPOINT
  ) {
    return fail("invalid_assertion");
  }

  if (field("return_to") !== expectedReturnTo) {
    return fail("return_to_mismatch");
  }

  const claimedId = field("claimed_id") ?? "";
  const steamId = CLAIMED_ID_PATTERN.exec(claimedId)?.[1];
  if (!steamId || field("identity") !== claimedId) {
    return fail("invalid_claimed_id");
  }

  const signed = new Set((field("signed") ?? "").split(","));
  if (!REQUIRED_SIGNED_FIELDS.every((name) => signed.has(name))) {
    return fail("missing_signed_field");
  }

  const nonce = field("response_nonce") ?? "";
  const nonceTime = Date.parse(nonce.slice(0, 20));
  if (
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z/.test(nonce) ||
    Number.isNaN(nonceTime) ||
    Math.abs(now.getTime() - nonceTime) > NONCE_MAX_AGE_MS
  ) {
    return fail("stale_nonce");
  }

  const verdict = await checkAuthentication(fields, fetch, timeoutMs);
  if (verdict !== "valid") return fail(verdict);

  if (!(await reserveNonce(nonce))) return fail("replayed_nonce");

  return { ok: true, steamId };
}

function fail(error: AssertionFailure): AssertionResult {
  return { ok: false, error };
}

async function checkAuthentication(
  fields: Map<string, string>,
  fetch: typeof globalThis.fetch,
  timeoutMs: number,
): Promise<"valid" | "steam_rejected_assertion" | "steam_unavailable"> {
  const body = new URLSearchParams(Object.fromEntries(fields));
  body.set("openid.mode", "check_authentication");

  let text: string;
  try {
    const response = await fetch(STEAM_OPENID_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (response.status !== 200) return "steam_unavailable";
    text = await response.text();
  } catch {
    return "steam_unavailable";
  }

  const reply = new Map<string, string>();
  for (const line of text.split("\n")) {
    if (line === "") continue;
    const index = line.indexOf(":");
    if (index <= 0) return "steam_rejected_assertion";
    const key = line.slice(0, index);
    if (reply.has(key)) return "steam_rejected_assertion";
    reply.set(key, line.slice(index + 1));
  }
  return reply.get("ns") === OPENID_NS && reply.get("is_valid") === "true"
    ? "valid"
    : "steam_rejected_assertion";
}
