import type { BetterAuthPlugin, GenericEndpointContext } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";

import { readHeldIdentity, releaseHeldIdentity } from "../steam/held-identity";
import { linkSteamToUser } from "../steam/link";
import {
  STEAM_CALLBACK_PATH,
  STEAM_CREATE_ACCOUNT_PATH,
} from "../steam/plugin";
import { LEGACY_ERROR_CODES } from "./error-codes";

/** The only routes that may start a session for a user who has Steam. */
const STEAM_SESSION_PATHS = new Set([
  STEAM_CALLBACK_PATH,
  STEAM_CREATE_ACCOUNT_PATH,
]);

/** Discord, Google and email code sign-in routes. */
export const LEGACY_SIGN_IN_PATHS = new Set([
  "/callback/:id",
  "/sign-in/social",
  "/sign-in/email-otp",
]);

export const legacySignIn = () =>
  ({
    id: "legacy-sign-in",
    hooks: {
      after: [
        {
          matcher: (ctx) => LEGACY_SIGN_IN_PATHS.has(ctx.path ?? ""),
          handler: createAuthMiddleware(linkHeldIdentity),
        },
      ],
    },
    init() {
      return {
        options: {
          databaseHooks: {
            session: {
              create: {
                async before(
                  session: { userId: string },
                  ctx: GenericEndpointContext | null,
                ) {
                  if (!ctx?.path || STEAM_SESSION_PATHS.has(ctx.path)) return;
                  const user = await ctx.context.internalAdapter.findUserById(
                    session.userId,
                  );
                  if ((user as { steamId?: string | null } | null)?.steamId) {
                    throw new APIError("FORBIDDEN", {
                      code: "SIGNS_IN_WITH_STEAM",
                      message: LEGACY_ERROR_CODES.SIGNS_IN_WITH_STEAM,
                    });
                  }
                },
              },
            },
          },
        },
      };
    },
  }) satisfies BetterAuthPlugin;

/** Links the Steam identity the welcome screen held to the account that just signed in. */
async function linkHeldIdentity(ctx: GenericEndpointContext) {
  const signedIn = ctx.context.newSession;
  if (!signedIn) return;
  const held = await readHeldIdentity(ctx);
  if (!held) return;
  await releaseHeldIdentity(ctx);
  const linked = await linkSteamToUser(ctx, signedIn.user.id, {
    steamId: held.steamId,
    name: held.name,
    image: held.image,
  });
  if (linked.ok) {
    await setSessionCookie(ctx, {
      session: signedIn.session,
      user: linked.user,
    });
  }
}
