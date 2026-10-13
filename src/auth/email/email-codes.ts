import type { GenericEndpointContext } from "better-auth";
import {
  APIError,
  createAuthMiddleware,
  getSessionFromCtx,
} from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { emailOTP } from "better-auth/plugins";

import { isPlaceholderEmail } from "../placeholder-email";
import { codeEmail } from "./code-email";
import type { EmailSender } from "./sender";

export { isPlaceholderEmail };

export const CODE_EXPIRES_IN_SECONDS = 10 * 60;

const SEND_SIGN_IN_CODE_PATH = "/email-otp/send-verification-otp";
const REQUEST_VERIFICATION_CODE_PATH = "/email-otp/request-email-change";
const CONFIRM_VERIFICATION_CODE_PATH = "/email-otp/change-email";

/** Email OTP routes the site doesn't use. Verification codes go through the email change routes. */
export const UNUSED_EMAIL_CODE_PATHS = [
  "/email-otp/request-password-reset",
  "/email-otp/reset-password",
  "/forget-password/email-otp",
  "/email-otp/verify-email",
];

export const CODES_PER_ADDRESS = 3;
export const CODES_PER_ADDRESS_WINDOW_SECONDS = 10 * 60;

/** Counts a code request against the address, throwing 429 once it is over the limit. */
async function countCodeForAddress(ctx: GenericEndpointContext, email: string) {
  const adapter = ctx.context.internalAdapter;
  const identifier = `email-code-requests:${email}`;
  const existing = await adapter.findVerificationValue(identifier);

  if (!existing || existing.expiresAt <= new Date()) {
    if (existing) await adapter.deleteVerificationByIdentifier(identifier);
    await adapter.createVerificationValue({
      identifier,
      value: "1",
      expiresAt: new Date(Date.now() + CODES_PER_ADDRESS_WINDOW_SECONDS * 1000),
    });
    return;
  }

  const count = Number.parseInt(existing.value, 10) || 0;
  if (count >= CODES_PER_ADDRESS) {
    throw new APIError("TOO_MANY_REQUESTS", {
      code: "TOO_MANY_CODE_REQUESTS",
      message: "Too many codes were sent to this address. Try again later.",
    });
  }
  await adapter.updateVerificationByIdentifier(identifier, {
    value: String(count + 1),
  });
}

export function emailCodes(options: { sender: EmailSender }) {
  const plugin = emailOTP({
    otpLength: 6,
    expiresIn: CODE_EXPIRES_IN_SECONDS,
    disableSignUp: true,
    storeOTP: "hashed",
    changeEmail: { enabled: true },
    async sendVerificationOTP({ email, otp, type }, ctx) {
      const message = codeEmail({
        to: email,
        code: otp,
        purpose: type === "sign-in" ? "sign-in" : "verify-email",
        expiresInMinutes: CODE_EXPIRES_IN_SECONDS / 60,
      });
      // Not awaited, so response time doesn't show whether an email went out.
      options.sender.send(message).catch((error: unknown) => {
        ctx?.context.logger.error("Failed to send a code email", error);
      });
    },
  });

  return {
    ...plugin,
    hooks: {
      ...plugin.hooks,
      before: [
        {
          matcher: (context: { path?: string }) =>
            context.path === SEND_SIGN_IN_CODE_PATH,
          handler: createAuthMiddleware(async (ctx) => {
            if (ctx.body?.type !== "sign-in") {
              throw new APIError("BAD_REQUEST", {
                code: "INVALID_OTP_TYPE",
                message: "Invalid OTP type",
              });
            }
            const email = String(ctx.body?.email ?? "").toLowerCase();
            await countCodeForAddress(ctx, email);
            const found =
              await ctx.context.internalAdapter.findUserByEmail(email);
            const canReceiveCode =
              found?.user.emailVerified && !isPlaceholderEmail(email);
            if (!canReceiveCode) return ctx.json({ success: true });
          }),
        },
        {
          matcher: (context: { path?: string }) =>
            context.path === REQUEST_VERIFICATION_CODE_PATH,
          handler: createAuthMiddleware(async (ctx) => {
            // The route refuses signed-out requests itself; they mustn't use up an address's codes.
            const session = await getSessionFromCtx(ctx, {
              disableCookieCache: true,
            });
            if (!session) return;
            const email = String(ctx.body?.newEmail ?? "").toLowerCase();
            if (isPlaceholderEmail(email)) {
              throw new APIError("BAD_REQUEST", {
                code: "INVALID_EMAIL",
                message: "Invalid email",
              });
            }
            const isCurrentEmail = email === session.user.email.toLowerCase();
            if (isCurrentEmail && session.user.emailVerified) {
              throw emailAlreadyVerified();
            }
            await countCodeForAddress(ctx, email);
            const owner =
              await ctx.context.internalAdapter.findUserByEmail(email);
            if (owner && owner.user.id !== session.user.id) {
              throw new APIError("BAD_REQUEST", {
                code: "EMAIL_BELONGS_TO_ANOTHER_ACCOUNT",
                message: "This email belongs to another account.",
              });
            }
            // better-auth's email change refuses the address the user already has.
            if (isCurrentEmail) {
              await plugin.endpoints.sendVerificationOTP({
                ...ctx,
                method: "POST",
                asResponse: false,
                returnHeaders: false,
                body: { email, type: "email-verification" },
              });
              return ctx.json({ success: true });
            }
          }),
        },
        {
          matcher: (context: { path?: string }) =>
            context.path === CONFIRM_VERIFICATION_CODE_PATH,
          handler: createAuthMiddleware(async (ctx) => {
            const session = await getSessionFromCtx(ctx, {
              disableCookieCache: true,
            });
            if (!session) return;
            const email = String(ctx.body?.newEmail ?? "").toLowerCase();
            if (email !== session.user.email.toLowerCase()) return;
            if (session.user.emailVerified) throw emailAlreadyVerified();

            await plugin.endpoints.verifyEmailOTP({
              ...ctx,
              method: "POST",
              asResponse: false,
              returnHeaders: false,
              body: { email, otp: String(ctx.body?.otp ?? "") },
            });
            await setSessionCookie(ctx, {
              session: session.session,
              user: { ...session.user, emailVerified: true },
            });
            return ctx.json({ success: true });
          }),
        },
      ],
    },
  };
}

function emailAlreadyVerified() {
  return new APIError("BAD_REQUEST", {
    code: "EMAIL_ALREADY_VERIFIED",
    message: "This email is already verified.",
  });
}
