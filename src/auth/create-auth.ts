import type { DeleteOwnedDataResult } from "@/server/users/account-deletion";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { admin, username } from "better-auth/plugins";
import { userAc } from "better-auth/plugins/admin/access";

import {
  DELETION_ERROR_CODES,
  FRESH_SESSION_SECONDS,
  UNUSED_DELETION_PATHS,
} from "./account/deletion";
import { accountSettings, UNUSED_ACCOUNT_PATHS } from "./account/plugin";
import { emailCodes, UNUSED_EMAIL_CODE_PATHS } from "./email/email-codes";
import type { EmailSender } from "./email/sender";
import { legacySignIn, steamGate } from "./legacy/plugin";
import { legacySocialProviders } from "./legacy/providers";
import { steam } from "./steam/plugin";
import {
  isValidUsername,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
} from "./username";

const DAY_SECONDS = 60 * 60 * 24;

/** Every admin plugin route. The public host serves none of them. */
export const ADMIN_PATHS = [
  "/admin/set-role",
  "/admin/get-user",
  "/admin/create-user",
  "/admin/update-user",
  "/admin/list-users",
  "/admin/list-user-sessions",
  "/admin/unban-user",
  "/admin/ban-user",
  "/admin/impersonate-user",
  "/admin/stop-impersonating",
  "/admin/revoke-user-session",
  "/admin/revoke-user-sessions",
  "/admin/remove-user",
  "/admin/set-user-password",
  "/admin/has-permission",
];

/** Admin routes the admin host never serves; it keeps the rest. */
export const ADMIN_HOST_DISABLED_PATHS = [
  "/admin/set-user-password",
  "/admin/create-user",
  "/admin/set-role",
  "/admin/impersonate-user",
  "/admin/stop-impersonating",
  "/admin/update-user",
  "/admin/remove-user",
];

const ADMIN_SESSION_SECONDS = 8 * 60 * 60;

export interface CreateAuthOptions {
  database: BetterAuthOptions["database"];
  /** Used for every call to Steam. */
  fetch: typeof fetch;
  baseURL: string;
  secret: string;
  steamApiKey: string;
  steamTimeoutMs?: number;
  emailSender: EmailSender;
  rateLimit?: boolean;
  /** Set on the admin host only. */
  adminHost?: { adminUserIds: string[] };
  /** Legacy sign-in apps. A provider left out is not offered. */
  discord?: OAuthApp;
  google?: OAuthApp;
  /** Runs after a user is created or deleted, without holding up the request. */
  onUserCountChange?: () => Promise<void>;
  /** Runs once a user confirms a code for a new email. A failure is logged, not shown to the user. */
  onEmailVerified?: (user: { id: string; email: string }) => Promise<void>;
  /** Removes what the player owns before their user row goes. Without it, Delete account is off. */
  deleteOwnedData?: (userId: string) => Promise<DeleteOwnedDataResult>;
}

export interface OAuthApp {
  clientId: string;
  clientSecret: string;
}

export function createAuth(options: CreateAuthOptions) {
  const { adminHost, deleteOwnedData } = options;
  const userCountChanged = async () => {
    void options.onUserCountChange?.().catch((error: unknown) => {
      console.error("auth: user count update failed", error);
    });
  };
  return betterAuth({
    appName: "Rust Conveyor Filters",
    baseURL: options.baseURL,
    secret: options.secret,
    database: options.database,
    session: adminHost
      ? {
          expiresIn: ADMIN_SESSION_SECONDS,
          disableSessionRefresh: true,
          cookieCache: { enabled: false },
        }
      : {
          expiresIn: 30 * DAY_SECONDS,
          updateAge: DAY_SECONDS,
          freshAge: FRESH_SESSION_SECONDS,
          cookieCache: { enabled: true, maxAge: 5 * 60 },
        },
    account: {
      storeStateStrategy: "database",
      accountLinking: {
        // Discord sign-in swaps an unverified email for a placeholder, so trusting it never links by an unverified email.
        trustedProviders: ["discord"],
        // Applies only to linking from settings; sign-in still links by matching verified email.
        allowDifferentEmails: true,
      },
    },
    emailVerification: {
      afterEmailVerification: async (user) => {
        await options.onEmailVerified?.(user).catch((error: unknown) => {
          console.error("auth: after email verification failed", error);
        });
      },
    },
    socialProviders: legacySocialProviders(options),
    user: {
      deleteUser: deleteOwnedData
        ? {
            enabled: true,
            beforeDelete: async (player) => {
              const result = await deleteOwnedData(player.id);
              if (!result.ok) {
                throw new APIError("BAD_REQUEST", {
                  code: "SUBSCRIPTION_ACTIVE",
                  message: DELETION_ERROR_CODES.SUBSCRIPTION_ACTIVE,
                });
              }
            },
          }
        : undefined,
      additionalFields: {
        isSubscriber: entitlement(),
        isDonator: entitlement(),
        isLegacyDonator: entitlement(),
        isServerBooster: entitlement(),
        isAdFree: entitlement(),
        verifiedType: { type: "string", required: false, input: false },
        seenTours: {
          type: "string[]",
          required: false,
          defaultValue: [],
          input: true,
        },
      },
    },
    databaseHooks: {
      user: {
        create: { after: userCountChanged },
        delete: { after: userCountChanged },
      },
    },
    disabledPaths: [
      ...(adminHost ? ADMIN_HOST_DISABLED_PATHS : ADMIN_PATHS),
      ...UNUSED_EMAIL_CODE_PATHS,
      ...UNUSED_ACCOUNT_PATHS,
      ...UNUSED_DELETION_PATHS,
    ],
    rateLimit: { enabled: options.rateLimit },
    advanced: {
      // better-auth turns the origin check off under NODE_ENV=test unless told otherwise.
      disableOriginCheck: false,
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip", "x-forwarded-for"] },
    },
    plugins: [
      steam({
        apiKey: options.steamApiKey,
        fetch: options.fetch,
        timeoutMs: options.steamTimeoutMs,
      }),
      username({
        minUsernameLength: USERNAME_MIN_LENGTH,
        maxUsernameLength: USERNAME_MAX_LENGTH,
        usernameValidator: isValidUsername,
        validationOrder: { username: "post-normalization" },
        displayUsername: false,
      }),
      admin({
        adminUserIds: adminHost?.adminUserIds ?? [],
        // Admin rights come only from adminUserIds, never from a stored role.
        roles: { user: userAc },
        adminRoles: [],
      }),
      steamGate(),
      emailCodes({ sender: options.emailSender }),
      legacySignIn(),
      accountSettings(),
      nextCookies(),
    ],
  });
}

function entitlement() {
  return {
    type: "boolean",
    required: false,
    defaultValue: false,
    input: false,
  } as const;
}

export type Auth = ReturnType<typeof createAuth>;
