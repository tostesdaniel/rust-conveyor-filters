import { randomUUID } from "node:crypto";
import type { BetterAuthOptions } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { makeSignature } from "better-auth/crypto";

import { createAuth, type CreateAuthOptions } from "./create-auth";
import type { EmailMessage, EmailSender } from "./email/sender";
import {
  OPENID_NS,
  STEAM_CLAIMED_ID_PREFIX,
  STEAM_OPENID_ENDPOINT,
  STEAM_PLAYER_SUMMARIES_URL,
} from "./steam/openid";
import {
  STEAM_CREATE_ACCOUNT_PATH,
  STEAM_HELD_IDENTITY_PATH,
  STEAM_WELCOME_PATH,
} from "./steam/plugin";

export const TEST_BASE_URL = "http://localhost:3000";
export const TEST_STEAM_API_KEY = "test-steam-web-api-key";
const TEST_SECRET = "test-secret-that-is-at-least-32-characters-long";

type Row = Record<string, unknown>;
export type MemoryDb = Record<
  "user" | "session" | "account" | "verification",
  Row[]
>;

/** Memory adapter that rejects a duplicate primary key, as Postgres does. */
function strictMemoryAdapter(db: MemoryDb) {
  const base = memoryAdapter(db as unknown as Record<string, Row[]>);
  return (options: BetterAuthOptions) => {
    const adapter = base(options);
    return {
      ...adapter,
      create: (async (args: { model: string; data: Row }) => {
        const table = db[args.model as keyof MemoryDb] ?? [];
        if (args.data.id && table.some((row) => row.id === args.data.id)) {
          throw new Error(`duplicate key in ${args.model}`);
        }
        return adapter.create(args as Parameters<typeof adapter.create>[0]);
      }) as typeof adapter.create,
    };
  };
}

export interface FakePlayer {
  personaname?: string;
  avatarfull?: string;
  profileurl?: string;
}

type CheckAuthenticationReply = "steam" | "invalid" | "hang" | "redirect";

export interface ApproveOptions {
  /** Assertion fields to replace before Steam signs them. `null` removes one. */
  fields?: Record<string, string | null>;
  nonceTime?: Date;
}

/** Plays Steam's sign-in page and its Web API in tests. */
export function createFakeSteam() {
  const players = new Map<string, FakePlayer>();
  const issued = new Map<string, Record<string, string>>();
  const requests: Request[] = [];
  const steam = {
    players,
    requests,
    checkAuthentication: "steam" as CheckAuthenticationReply,
    playerSummaries: "ok" as "ok" | "fail" | "wrong-player",

    fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      requests.push(request.clone());
      const url = new URL(request.url);

      if (`${url.origin}${url.pathname}` === STEAM_OPENID_ENDPOINT) {
        return checkAuthentication(request, init?.signal ?? undefined);
      }
      if (`${url.origin}${url.pathname}` === STEAM_PLAYER_SUMMARIES_URL) {
        return playerSummaries(request, url);
      }
      return new Response("Not Found", { status: 404 });
    }) as typeof fetch,

    /** Plays the user approving the sign-in on Steam; returns the URL Steam redirects to. */
    approve(loginUrl: string, steamId: string, options: ApproveOptions = {}) {
      const login = new URL(loginUrl);
      const returnTo = login.searchParams.get("openid.return_to") ?? "";
      const claimedId = `${STEAM_CLAIMED_ID_PREFIX}${steamId}`;
      const nonceTime = (options.nonceTime ?? new Date())
        .toISOString()
        .replace(/\.\d{3}Z$/, "Z");
      const fields: Record<string, string> = {
        "openid.ns": OPENID_NS,
        "openid.mode": "id_res",
        "openid.op_endpoint": STEAM_OPENID_ENDPOINT,
        "openid.claimed_id": claimedId,
        "openid.identity": claimedId,
        "openid.return_to": returnTo,
        "openid.response_nonce": `${nonceTime}${randomUUID().slice(0, 8)}`,
        "openid.assoc_handle": "1234567890",
        "openid.signed":
          "signed,op_endpoint,claimed_id,identity,return_to,response_nonce,assoc_handle",
      };
      for (const [key, value] of Object.entries(options.fields ?? {})) {
        if (value === null) delete fields[key];
        else fields[key] = value;
      }
      const sig = randomUUID();
      fields["openid.sig"] = sig;
      issued.set(sig, { ...fields });

      const callback = new URL(returnTo);
      for (const [key, value] of Object.entries(fields)) {
        callback.searchParams.append(key, value);
      }
      return callback.toString();
    },
  };

  async function checkAuthentication(
    request: Request,
    signal: AbortSignal | undefined,
  ) {
    if (steam.checkAuthentication === "hang") {
      return new Promise<Response>((_, reject) => {
        signal?.addEventListener("abort", () => reject(signal.reason));
      });
    }
    if (steam.checkAuthentication === "redirect") {
      return new Response(null, {
        status: 302,
        headers: { location: "https://steamcommunity.example/elsewhere" },
      });
    }
    const body = new URLSearchParams(await request.text());
    const signed = issued.get(body.get("openid.sig") ?? "");
    const valid =
      steam.checkAuthentication === "steam" &&
      body.get("openid.mode") === "check_authentication" &&
      signed !== undefined &&
      Object.entries(signed).every(
        ([key, value]) => key === "openid.mode" || body.get(key) === value,
      );
    return new Response(`ns:${OPENID_NS}\nis_valid:${valid}\n`, {
      status: 200,
      headers: { "content-type": "text/plain" },
    });
  }

  function playerSummaries(request: Request, url: URL) {
    if (steam.playerSummaries === "fail") {
      return new Response("Service Unavailable", { status: 503 });
    }
    if (request.headers.get("x-webapi-key") !== TEST_STEAM_API_KEY) {
      return new Response("Forbidden", { status: 403 });
    }
    if (steam.playerSummaries === "wrong-player") {
      return Response.json({
        response: {
          players: [
            { steamid: "76561198999999999", personaname: "Someone Else" },
          ],
        },
      });
    }
    const steamIds = (url.searchParams.get("steamids") ?? "").split(",");
    const players = steamIds.flatMap((steamid) => {
      const player = steam.players.get(steamid);
      return player ? [{ steamid, ...player }] : [];
    });
    return Response.json({ response: { players } });
  }

  return steam;
}

export type FakeSteam = ReturnType<typeof createFakeSteam>;

/** Stands in for Resend and keeps every message it is asked to send. */
export function createFakeEmailSender() {
  const messages: EmailMessage[] = [];
  const sender: EmailSender & { messages: EmailMessage[] } = {
    messages,
    async send(message) {
      messages.push(message);
    },
  };
  return sender;
}

export type FakeEmailSender = ReturnType<typeof createFakeEmailSender>;

export const TEST_DISCORD_APP = {
  clientId: "test-discord-client",
  clientSecret: "test-discord-secret",
};
export const TEST_GOOGLE_APP = {
  clientId: "test-google-client.apps.googleusercontent.com",
  clientSecret: "test-google-secret",
};

const DISCORD_TOKEN_URL = "https://discord.com/api/oauth2/token";
const DISCORD_ME_URL = "https://discord.com/api/users/@me";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";

/** The parts of Discord's `/users/@me` reply the site reads. */
export interface FakeDiscordProfile {
  id: string;
  username: string;
  global_name?: string | null;
  email?: string | null;
  verified?: boolean;
  avatar?: string | null;
}

/** The parts of Google's ID token claims the site reads. */
export interface FakeGoogleProfile {
  sub: string;
  email: string;
  email_verified: boolean;
  name?: string;
  picture?: string;
}

type FakeGrant =
  | { provider: "discord"; profile: FakeDiscordProfile }
  | { provider: "google"; profile: FakeGoogleProfile };

function unsignedJwt(claims: Record<string, unknown>) {
  const part = (value: unknown) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${part({ alg: "RS256", kid: "test", typ: "JWT" })}.${part(claims)}.c2ln`;
}

/** Plays Discord's and Google's consent screens and token endpoints in tests. */
export function createFakeOAuth() {
  const grants = new Map<string, FakeGrant>();
  const accessTokens = new Map<string, FakeDiscordProfile>();

  const fakeFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const endpoint = `${url.origin}${decodeURIComponent(url.pathname)}`;

    if (endpoint === DISCORD_TOKEN_URL || endpoint === GOOGLE_TOKEN_URL) {
      const body = new URLSearchParams(await request.text());
      const grant = grants.get(body.get("code") ?? "");
      const provider = endpoint === DISCORD_TOKEN_URL ? "discord" : "google";
      if (!grant || grant.provider !== provider) {
        return Response.json({ error: "invalid_grant" }, { status: 400 });
      }
      grants.delete(body.get("code")!);
      const accessToken = randomUUID();
      if (grant.provider === "discord") {
        accessTokens.set(accessToken, grant.profile);
        return Response.json({
          access_token: accessToken,
          token_type: "Bearer",
          expires_in: 604800,
          scope: "identify email",
        });
      }
      const now = Math.floor(Date.now() / 1000);
      return Response.json({
        access_token: accessToken,
        token_type: "Bearer",
        expires_in: 3599,
        scope: "openid email profile",
        id_token: unsignedJwt({
          iss: "https://accounts.google.com",
          aud: TEST_GOOGLE_APP.clientId,
          iat: now,
          exp: now + 3600,
          ...grant.profile,
        }),
      });
    }
    if (endpoint === DISCORD_ME_URL) {
      const token = request.headers
        .get("authorization")
        ?.replace(/^Bearer /, "");
      const profile = accessTokens.get(token ?? "");
      if (!profile) return Response.json({ message: "401" }, { status: 401 });
      return Response.json({
        discriminator: "0",
        avatar: null,
        global_name: null,
        ...profile,
      });
    }
    return new Response("Not Found", { status: 404 });
  }) as typeof globalThis.fetch;

  return {
    fetch: fakeFetch,
    /** Plays the user approving the app; returns the URL the provider redirects to. */
    approve(authorizationUrl: string, grant: FakeGrant) {
      const authorize = new URL(authorizationUrl);
      const code = randomUUID();
      grants.set(code, grant);
      const callback = new URL(authorize.searchParams.get("redirect_uri")!);
      callback.searchParams.set("code", code);
      callback.searchParams.set("state", authorize.searchParams.get("state")!);
      return callback.toString();
    },
  };
}

export type FakeOAuth = ReturnType<typeof createFakeOAuth>;

/** A cookie-keeping client that talks to the auth handler like a browser. */
export function createBrowser(
  auth: { handler: (request: Request) => Promise<Response> },
  options: { ip?: string } = {},
) {
  const cookies = new Map<string, string>();
  const ip =
    options.ip ??
    `10.0.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`;

  async function send(pathOrUrl: string, init: RequestInit = {}) {
    const url = pathOrUrl.startsWith("http")
      ? pathOrUrl
      : `${TEST_BASE_URL}/api/auth${pathOrUrl}`;
    const headers = new Headers(init.headers);
    headers.set("x-forwarded-for", ip);
    if (cookies.size > 0) {
      headers.set(
        "cookie",
        [...cookies].map(([name, value]) => `${name}=${value}`).join("; "),
      );
    }
    const response = await auth.handler(new Request(url, { ...init, headers }));
    for (const line of response.headers.getSetCookie()) {
      const [pair, ...attributes] = line.split(";");
      const index = pair!.indexOf("=");
      const name = pair!.slice(0, index).trim();
      const value = pair!.slice(index + 1).trim();
      const expired = attributes.some((a) => /^\s*max-age=0\s*$/i.test(a));
      if (expired || value === "") cookies.delete(name);
      else cookies.set(name, value);
    }
    return response;
  }

  return {
    cookies,
    /** Request headers carrying this browser's cookies, for `auth.api` calls. */
    headers: () =>
      new Headers({
        cookie: [...cookies]
          .map(([name, value]) => `${name}=${value}`)
          .join("; "),
      }),
    get: (pathOrUrl: string) =>
      send(pathOrUrl, { method: "GET", redirect: "manual" }),
    post: (path: string, body: unknown = {}) =>
      send(path, {
        method: "POST",
        headers: { "content-type": "application/json", origin: TEST_BASE_URL },
        body: JSON.stringify(body),
      }),
    async session() {
      const response = await send("/get-session", { method: "GET" });
      return (await response.json()) as {
        user: Row & { id: string };
        session: Row;
      } | null;
    },
  };
}

export type Browser = ReturnType<typeof createBrowser>;

/** An auth instance from the real factory, on the memory adapter and a fake Steam. */
export function createTestAuth(overrides: Partial<CreateAuthOptions> = {}) {
  const db: MemoryDb = { user: [], session: [], account: [], verification: [] };
  const steam = createFakeSteam();
  const email = createFakeEmailSender();
  const auth = createAuth({
    database: strictMemoryAdapter(db),
    fetch: steam.fetch,
    baseURL: TEST_BASE_URL,
    secret: TEST_SECRET,
    steamApiKey: TEST_STEAM_API_KEY,
    steamTimeoutMs: 50,
    emailSender: email,
    discord: TEST_DISCORD_APP,
    google: TEST_GOOGLE_APP,
    ...overrides,
  });
  const oauth = createFakeOAuth();

  /** Runs a Discord or Google sign-in through the fake provider; returns the callback's response. */
  async function signInWithOAuth(
    browser: Browser,
    grant: FakeGrant,
    body: { callbackURL?: string; errorCallbackURL?: string } = {},
  ) {
    const start = await browser.post("/sign-in/social", {
      provider: grant.provider,
      callbackURL: "/auth/link-steam",
      errorCallbackURL: "/auth/legacy-sign-in",
      ...body,
    });
    const { url } = (await start.json()) as { url: string };
    // Discord and Google are reached through the global fetch.
    const realFetch = globalThis.fetch;
    globalThis.fetch = oauth.fetch;
    try {
      return await browser.get(oauth.approve(url, grant));
    } finally {
      globalThis.fetch = realFetch;
    }
  }

  /** Links a Discord account to the signed-in browser through the fake provider; returns the callback's response. */
  async function linkDiscord(
    browser: Browser,
    profile: FakeDiscordProfile,
    body: { callbackURL?: string; errorCallbackURL?: string } = {},
  ) {
    const start = await browser.post("/link-social", {
      provider: "discord",
      callbackURL: "/account",
      errorCallbackURL: "/account",
      ...body,
    });
    if (!start.ok) return start;
    const { url } = (await start.json()) as { url: string };
    const realFetch = globalThis.fetch;
    globalThis.fetch = oauth.fetch;
    try {
      return await browser.get(
        oauth.approve(url, { provider: "discord", profile }),
      );
    } finally {
      globalThis.fetch = realFetch;
    }
  }

  async function startSteamSignIn(
    browser: Browser,
    body: Record<string, unknown> = { callbackURL: "/" },
  ) {
    const response = await browser.post("/sign-in/steam", body);
    const { url } = (await response.json()) as { url: string };
    return url;
  }

  /** Goes to Steam and back, stopping where the callback redirects. */
  async function returnFromSteam(
    browser: Browser,
    steamId: string,
    callbackURL = "/",
  ) {
    const loginUrl = await startSteamSignIn(browser, { callbackURL });
    return browser.get(steam.approve(loginUrl, steamId));
  }

  /** Signs a browser in through Steam, picking the suggested Username on the welcome screen if it shows. */
  async function signInWithSteam(
    browser: Browser,
    steamId: string,
    callbackURL = "/",
    options: { username?: string } = {},
  ) {
    const response = await returnFromSteam(browser, steamId, callbackURL);
    if (response.headers.get("location") !== STEAM_WELCOME_PATH) {
      return response;
    }
    const held = (await (
      await browser.get(STEAM_HELD_IDENTITY_PATH)
    ).json()) as { username: string };
    return browser.post(STEAM_CREATE_ACCOUNT_PATH, {
      username: options.username ?? held.username,
    });
  }

  /** Creates a user with no Steam account and gives the browser a session for it. */
  async function signInWithoutSteam(
    browser: Browser,
    fields: { name: string; email: string; username?: string },
  ) {
    const context = await auth.$context;
    const user = await context.internalAdapter.createUser(
      { emailVerified: true, ...fields },
      { method: "email" },
    );
    const session = await context.internalAdapter.createSession(user.id);
    const signature = await makeSignature(session.token, TEST_SECRET);
    browser.cookies.set(
      "better-auth.session_token",
      encodeURIComponent(`${session.token}.${signature}`),
    );
    return user;
  }

  return {
    auth,
    db,
    steam,
    email,
    oauth,
    signInWithOAuth,
    linkDiscord,
    startSteamSignIn,
    returnFromSteam,
    signInWithSteam,
    signInWithoutSteam,
  };
}

/** An admin host auth instance; `promote` puts a user on its admin list. */
export function createAdminTestAuth(
  overrides: Partial<CreateAuthOptions> = {},
) {
  const adminUserIds: string[] = [];
  const t = createTestAuth({ ...overrides, adminHost: { adminUserIds } });
  return { ...t, promote: (userId: string) => adminUserIds.push(userId) };
}

export type TestAuth = ReturnType<typeof createTestAuth>;
