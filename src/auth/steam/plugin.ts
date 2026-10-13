import { createHash } from "node:crypto";
import type {
  BetterAuthPlugin,
  GenericEndpointContext,
  User,
} from "better-auth";
import {
  APIError,
  createAuthEndpoint,
  getSessionFromCtx,
  isAPIError,
  sessionMiddleware,
} from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { generateState, parseState } from "better-auth/oauth2";
import { USERNAME_ERROR_CODES } from "better-auth/plugins";
import * as z from "zod";

import {
  isValidUsername,
  suggestUsername,
  usernameProblem,
  withRandomSuffix,
  type UsernameProblem,
} from "../username";
import {
  holdIdentity,
  readHeldIdentity,
  releaseHeldIdentity,
} from "./held-identity";
import { linkSteamToUser, STEAM_PROVIDER_ID } from "./link";
import { buildSteamLoginUrl, verifySteamAssertion } from "./openid";
import { fetchSteamProfile, type SteamProfile } from "./player-summaries";

export { STEAM_PROVIDER_ID };
export const STEAM_SIGN_IN_PATH = "/sign-in/steam";
export const STEAM_LINK_PATH = "/steam/link";
export const STEAM_CALLBACK_PATH = "/steam/callback";
export const STEAM_HELD_IDENTITY_PATH = "/steam/held-identity";
export const STEAM_CREATE_ACCOUNT_PATH = "/steam/create-account";
export const STEAM_WELCOME_PATH = "/auth/welcome";

export const STEAM_ERROR_CODES = {
  STEAM_IDENTITY_EXPIRED:
    "Your Steam sign-in has expired. Sign in through Steam again.",
  STEAM_ACCOUNT_EXISTS:
    "This Steam account already has an account. Sign in through Steam again.",
} as const;

const USERNAME_ATTEMPTS = 5;
const NONCE_RESERVATION_MS = 15 * 60 * 1000;

export interface SteamPluginOptions {
  apiKey: string;
  fetch: typeof fetch;
  timeoutMs?: number;
}

export function placeholderEmail(steamId: string) {
  return `${steamId}@steam.placeholder.invalid`;
}

const redirectBody = z.object({
  callbackURL: z.string().optional(),
  errorCallbackURL: z.string().optional(),
  disableRedirect: z.boolean().optional(),
});

export const steam = (options: SteamPluginOptions) => {
  const timeoutMs = options.timeoutMs ?? 5000;

  return {
    id: "steam",
    schema: {
      user: {
        fields: {
          steamId: {
            type: "string",
            required: false,
            unique: true,
            input: false,
          },
        },
      },
    },
    rateLimit: [
      {
        pathMatcher: (path) =>
          path === STEAM_SIGN_IN_PATH ||
          path === STEAM_LINK_PATH ||
          path === STEAM_CALLBACK_PATH ||
          path === STEAM_CREATE_ACCOUNT_PATH,
        window: 60,
        max: 10,
      },
    ],
    endpoints: {
      signInSteam: createAuthEndpoint(
        STEAM_SIGN_IN_PATH,
        { method: "POST", body: redirectBody },
        async (c) => {
          const { state } = await generateState(c);
          return c.json({
            url: buildSteamLoginUrl(callbackUrl(c.context.baseURL, state)),
            redirect: !c.body.disableRedirect,
          });
        },
      ),

      linkSteam: createAuthEndpoint(
        STEAM_LINK_PATH,
        { method: "POST", body: redirectBody, use: [sessionMiddleware] },
        async (c) => {
          const { user } = c.context.session;
          const { state } = await generateState(c, {
            link: { userId: user.id, email: user.email },
          });
          return c.json({
            url: buildSteamLoginUrl(callbackUrl(c.context.baseURL, state)),
            redirect: !c.body.disableRedirect,
          });
        },
      ),

      steamCallback: createAuthEndpoint(
        STEAM_CALLBACK_PATH,
        {
          method: "GET",
          query: z.record(z.string(), z.unknown()).optional(),
        },
        async (c) => {
          const defaultErrorURL = `${c.context.baseURL}/error`;
          const params = new URL(c.request?.url ?? defaultErrorURL)
            .searchParams;
          if (!c.request || params.getAll("state").length !== 1) {
            throw c.redirect(withError(defaultErrorURL, "state_not_found"));
          }

          const state = await parseState(c);
          const errorURL = state.errorURL ?? defaultErrorURL;
          const fail = (code: string): never => {
            throw c.redirect(withError(errorURL, code));
          };

          const assertion = await verifySteamAssertion({
            params,
            expectedReturnTo: callbackUrl(
              c.context.baseURL,
              params.get("state")!,
            ),
            fetch: options.fetch,
            timeoutMs,
            reserveNonce: (nonce) =>
              c.context.internalAdapter.reserveVerificationValue({
                identifier: `steam-nonce:${createHash("sha256").update(nonce).digest("hex")}`,
                value: "used",
                expiresAt: new Date(Date.now() + NONCE_RESERVATION_MS),
              }),
          });
          if (!assertion.ok) return fail(assertion.error);
          const { steamId } = assertion;

          const profile = await fetchSteamProfile(steamId, {
            apiKey: options.apiKey,
            fetch: options.fetch,
            timeoutMs,
          });
          const profileFields = profile
            ? { name: profile.persona, image: profile.avatarUrl }
            : {};

          const owner = await c.context.internalAdapter.findAccountOwnerByKey({
            providerId: STEAM_PROVIDER_ID,
            accountId: steamId,
          });
          if (owner?.kind === "orphaned") return fail("unable_to_link_account");

          if (state.link) {
            const current = await getSessionFromCtx(c);
            if (!current || current.user.id !== state.link.userId) {
              return fail("link_session_mismatch");
            }
            const linked = await linkSteamToUser(c, current.user.id, {
              steamId,
              ...profileFields,
            });
            if (!linked.ok) {
              throw c.redirect(
                withError(errorURL, linked.error, {
                  username: linked.ownerUsername,
                }),
              );
            }
            await setSessionCookie(c, {
              session: current.session,
              user: linked.user,
            });
            throw c.redirect(state.callbackURL);
          }

          if (!owner) {
            await holdIdentity(c, {
              steamId,
              name: profile?.persona ?? steamId,
              image: profile?.avatarUrl ?? null,
              username: await suggestFreeUsername(c, profile),
              callbackURL: state.callbackURL,
            });
            throw c.redirect(STEAM_WELCOME_PATH);
          }

          const user: User =
            (profile &&
              (await c.context.internalAdapter.updateUser(
                owner.user.id,
                profileFields,
              ))) ||
            owner.user;

          try {
            await startSession(c, user);
          } catch (error) {
            if (isAPIError(error)) {
              return fail(
                String(error.body?.code ?? "unable_to_create_session"),
              );
            }
            throw error;
          }
          throw c.redirect(state.callbackURL);
        },
      ),

      getSteamHeldIdentity: createAuthEndpoint(
        STEAM_HELD_IDENTITY_PATH,
        { method: "GET" },
        async (c) => {
          const held = await readHeldIdentity(c);
          return c.json(
            held
              ? { name: held.name, image: held.image, username: held.username }
              : null,
          );
        },
      ),

      createSteamAccount: createAuthEndpoint(
        STEAM_CREATE_ACCOUNT_PATH,
        { method: "POST", body: z.object({ username: z.string() }) },
        async (c) => {
          const held = await readHeldIdentity(c);
          if (!held) {
            throw new APIError("UNAUTHORIZED", {
              code: "STEAM_IDENTITY_EXPIRED",
              message: STEAM_ERROR_CODES.STEAM_IDENTITY_EXPIRED,
            });
          }
          if (await steamAccountExists(c, held.steamId)) {
            await releaseHeldIdentity(c);
            throw steamAccountExistsError();
          }
          const problem = usernameProblem(c.body.username.toLowerCase());
          if (problem) throw usernameRefused(problem);

          const newUser = {
            name: held.name,
            email: placeholderEmail(held.steamId),
            emailVerified: false,
            image: held.image,
            username: c.body.username,
            steamId: held.steamId,
          };
          let user: User;
          try {
            ({ user } = await c.context.internalAdapter.createOAuthUser(
              newUser,
              { providerId: STEAM_PROVIDER_ID, accountId: held.steamId },
            ));
          } catch (error) {
            if (isAPIError(error)) throw error;
            if (await steamAccountExists(c, held.steamId)) {
              await releaseHeldIdentity(c);
              throw steamAccountExistsError();
            }
            if (await usernameTaken(c, c.body.username.toLowerCase())) {
              throw new APIError("BAD_REQUEST", {
                code: "USERNAME_IS_ALREADY_TAKEN",
                message: USERNAME_ERROR_CODES.USERNAME_IS_ALREADY_TAKEN.message,
              });
            }
            throw error;
          }

          await releaseHeldIdentity(c);
          await startSession(c, user);
          return c.json({ url: held.callbackURL, redirect: true });
        },
      ),
    },
  } satisfies BetterAuthPlugin;
};

function callbackUrl(baseURL: string, state: string) {
  return `${baseURL}${STEAM_CALLBACK_PATH}?state=${encodeURIComponent(state)}`;
}

function withError(
  url: string,
  error: string,
  extra: Record<string, string | undefined> = {},
) {
  const target = new URL(url, "http://placeholder.invalid");
  target.searchParams.set("error", error);
  for (const [key, value] of Object.entries(extra)) {
    if (value) target.searchParams.set(key, value);
  }
  return url.startsWith("/")
    ? `${target.pathname}${target.search}`
    : target.toString();
}

async function startSession(c: GenericEndpointContext, user: User) {
  const session = await c.context.internalAdapter.createSession(user.id);
  await setSessionCookie(c, { session, user });
}

async function steamAccountExists(c: GenericEndpointContext, steamId: string) {
  const owner = await c.context.internalAdapter.findAccountOwnerByKey({
    providerId: STEAM_PROVIDER_ID,
    accountId: steamId,
  });
  return owner !== null;
}

function steamAccountExistsError() {
  return new APIError("CONFLICT", {
    code: "STEAM_ACCOUNT_EXISTS",
    message: STEAM_ERROR_CODES.STEAM_ACCOUNT_EXISTS,
  });
}

function usernameRefused(problem: UsernameProblem) {
  const code =
    problem === "too_short"
      ? "USERNAME_TOO_SHORT"
      : problem === "too_long"
        ? "USERNAME_TOO_LONG"
        : "INVALID_USERNAME";
  return new APIError("BAD_REQUEST", {
    code,
    message: USERNAME_ERROR_CODES[code].message,
  });
}

async function usernameTaken(c: GenericEndpointContext, username: string) {
  const user = await c.context.adapter.findOne({
    model: "user",
    where: [{ field: "username", value: username }],
  });
  return user !== null;
}

async function suggestFreeUsername(
  c: GenericEndpointContext,
  profile: SteamProfile | null,
) {
  const suggestion = suggestUsername({
    customUrl: profile?.customUrl ?? null,
    persona: profile?.persona ?? null,
  });
  let candidate = suggestion;
  for (let attempt = 0; attempt < USERNAME_ATTEMPTS; attempt++) {
    if (attempt > 0) candidate = withRandomSuffix(suggestion);
    if (isValidUsername(candidate) && !(await usernameTaken(c, candidate))) {
      return candidate;
    }
  }
  return candidate;
}
