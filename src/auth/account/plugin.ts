import type {
  Account,
  BetterAuthPlugin,
  GenericEndpointContext,
} from "better-auth";
import {
  APIError,
  createAuthEndpoint,
  createAuthMiddleware,
  getSessionFromCtx,
  sessionMiddleware,
} from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";

import { recentDiscordProfile } from "./discord-profiles";

export const DISCORD_PROVIDER_ID = "discord";

export const UNLINK_DISCORD_PATH = "/unlink-discord";

/** Unlinking goes through `/unlink-discord`, which never touches Steam. */
export const UNUSED_ACCOUNT_PATHS = ["/unlink-account"];

export const ACCOUNT_ERROR_CODES = {
  DISPLAY_NAME_NOT_EDITABLE:
    "The Display name and avatar come from your linked accounts",
  USERNAME_REQUIRED: "Choose a Username",
  PROVIDER_NOT_LINKABLE: "Only Discord can be linked from Account settings",
  DISCORD_ALREADY_LINKED: "Unlink your Discord account first",
  DISCORD_NOT_LINKED: "No Discord account is linked",
} as const;

type ErrorCode = keyof typeof ACCOUNT_ERROR_CODES;

function refuse(code: ErrorCode) {
  return new APIError("BAD_REQUEST", {
    code,
    message: ACCOUNT_ERROR_CODES[code],
  });
}

function discordProfileFor(account: Partial<Account>) {
  if (account.providerId !== DISCORD_PROVIDER_ID || !account.accountId) {
    return null;
  }
  return recentDiscordProfile(account.accountId);
}

const unlinkDiscord = createAuthEndpoint(
  UNLINK_DISCORD_PATH,
  { method: "POST", use: [sessionMiddleware] },
  async (ctx) => {
    const { session, user } = ctx.context.session;
    const adapter = ctx.context.internalAdapter;
    const discord = (await adapter.findAccounts(user.id)).filter(
      (account) => account.providerId === DISCORD_PROVIDER_ID,
    );
    if (discord.length === 0) throw refuse("DISCORD_NOT_LINKED");
    for (const account of discord) await adapter.deleteAccount(account.id);

    let updated = user;
    const { steamId, username } = user as {
      steamId?: string | null;
      username?: string | null;
    };
    if (!steamId) {
      updated =
        (await adapter.updateUser(user.id, {
          name: username ?? "",
          image: null,
        })) ?? user;
    }
    await setSessionCookie(ctx, { session, user: updated });
    return ctx.json({ status: true });
  },
);

async function hasDiscord(ctx: GenericEndpointContext, userId: string) {
  const accounts = await ctx.context.internalAdapter.findAccounts(userId);
  return accounts.some((a) => a.providerId === DISCORD_PROVIDER_ID);
}

export const accountSettings = () =>
  ({
    id: "account-settings",
    schema: {
      account: {
        fields: {
          name: { type: "string", required: false, input: false },
        },
      },
    },
    init() {
      return {
        options: {
          databaseHooks: {
            account: {
              create: {
                async before(account, ctx) {
                  const profile = discordProfileFor(account);
                  if (!profile) return;
                  return { data: { ...account, name: profile.name } };
                },
                async after(account, ctx) {
                  const profile = discordProfileFor(account);
                  if (!profile || !ctx) return;
                  const adapter = ctx.context.internalAdapter;
                  const user = await adapter.findUserById(account.userId);
                  // Steam's name and avatar win over Discord's.
                  if (!user || (user as { steamId?: string | null }).steamId) {
                    return;
                  }
                  await adapter.updateUser(account.userId, {
                    name: profile.name,
                    image: profile.image,
                  });
                },
              },
            },
          },
        },
      };
    },
    endpoints: { unlinkDiscord },
    hooks: {
      before: [
        {
          matcher: (ctx) => ctx.path === "/update-user",
          handler: createAuthMiddleware(async (ctx) => {
            const body = (ctx.body ?? {}) as Record<string, unknown>;
            if (body.name !== undefined || body.image !== undefined) {
              throw refuse("DISPLAY_NAME_NOT_EDITABLE");
            }
            if ("username" in body && typeof body.username !== "string") {
              throw refuse("USERNAME_REQUIRED");
            }
          }),
        },
        {
          matcher: (ctx) => ctx.path === "/link-social",
          handler: createAuthMiddleware(async (ctx) => {
            if (ctx.body?.provider !== DISCORD_PROVIDER_ID) {
              throw refuse("PROVIDER_NOT_LINKABLE");
            }
            const session = await getSessionFromCtx(ctx);
            if (session && (await hasDiscord(ctx, session.user.id))) {
              throw refuse("DISCORD_ALREADY_LINKED");
            }
          }),
        },
      ],
    },
  }) satisfies BetterAuthPlugin;
