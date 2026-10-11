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
import * as z from "zod";

import { suggestUsername, withRandomSuffix } from "../username";
import { buildSteamLoginUrl, verifySteamAssertion } from "./openid";
import { fetchSteamProfile, type SteamProfile } from "./player-summaries";

export const STEAM_PROVIDER_ID = "steam";
export const STEAM_SIGN_IN_PATH = "/sign-in/steam";
export const STEAM_LINK_PATH = "/steam/link";
export const STEAM_CALLBACK_PATH = "/steam/callback";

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
          path === STEAM_CALLBACK_PATH,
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
            if (owner && owner.user.id !== state.link.userId) {
              return fail("account_already_linked_to_different_user");
            }
            const linkedSteamId = (current.user as { steamId?: string | null })
              .steamId;
            if (linkedSteamId && linkedSteamId !== steamId) {
              return fail("steam_already_linked");
            }
            if (!owner) {
              await c.context.internalAdapter.linkAccount({
                userId: state.link.userId,
                providerId: STEAM_PROVIDER_ID,
                accountId: steamId,
              });
            }
            await c.context.internalAdapter.updateUser(state.link.userId, {
              steamId,
              ...profileFields,
            });
            throw c.redirect(state.callbackURL);
          }

          let user: User;
          if (owner) {
            user =
              (profile &&
                (await c.context.internalAdapter.updateUser(
                  owner.user.id,
                  profileFields,
                ))) ||
              owner.user;
          } else {
            user = await createSteamUser(c, steamId, profile);
          }

          try {
            const session = await c.context.internalAdapter.createSession(
              user.id,
            );
            await setSessionCookie(c, { session, user });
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
    },
  } satisfies BetterAuthPlugin;
};

function callbackUrl(baseURL: string, state: string) {
  return `${baseURL}${STEAM_CALLBACK_PATH}?state=${encodeURIComponent(state)}`;
}

function withError(url: string, error: string) {
  const target = new URL(url, "http://placeholder.invalid");
  target.searchParams.set("error", error);
  return url.startsWith("/")
    ? `${target.pathname}${target.search}`
    : target.toString();
}

async function createSteamUser(
  c: GenericEndpointContext,
  steamId: string,
  profile: SteamProfile | null,
): Promise<User> {
  const suggestion = suggestUsername({
    customUrl: profile?.customUrl ?? null,
    persona: profile?.persona ?? null,
  });

  for (let attempt = 0; attempt < USERNAME_ATTEMPTS; attempt++) {
    const username = attempt === 0 ? suggestion : withRandomSuffix(suggestion);
    try {
      const newUser = {
        name: profile?.persona ?? steamId,
        email: placeholderEmail(steamId),
        emailVerified: false,
        image: profile?.avatarUrl ?? null,
        username,
        steamId,
      };
      const { user } = await c.context.internalAdapter.createOAuthUser(
        newUser,
        { providerId: STEAM_PROVIDER_ID, accountId: steamId },
      );
      return user;
    } catch (error) {
      if (await isUsernameCollision(c, error, username)) continue;
      throw error;
    }
  }
  throw new APIError("INTERNAL_SERVER_ERROR", {
    message: "Could not find a free Username",
  });
}

async function isUsernameCollision(
  c: GenericEndpointContext,
  error: unknown,
  username: string,
) {
  if (isAPIError(error)) {
    const code = error.body?.code;
    return code === "USERNAME_IS_ALREADY_TAKEN" || code === "INVALID_USERNAME";
  }
  const taken = await c.context.adapter.findOne({
    model: "user",
    where: [{ field: "username", value: username }],
  });
  return taken !== null;
}
