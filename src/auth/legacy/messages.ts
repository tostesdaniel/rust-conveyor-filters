import { LEGACY_ERROR_CODES } from "./error-codes";

const FALLBACK = "Something went wrong. Try again.";

const LEGACY_SIGN_IN_MESSAGES: Record<string, string> = {
  ...LEGACY_ERROR_CODES,
  signup_disabled:
    "No account uses that sign-in. New accounts sign in with Steam.",
  account_not_linked:
    "No account uses that sign-in. New accounts sign in with Steam.",
  access_denied: "Sign-in was cancelled.",
  BANNED_USER: "This account has been banned.",
  INVALID_OTP: "That code is wrong. Check the email and try again.",
  OTP_EXPIRED: "That code has expired. Send a new one.",
  TOO_MANY_ATTEMPTS: "Too many wrong codes. Send a new one.",
  TOO_MANY_CODE_REQUESTS:
    "Too many codes were sent to this address. Try again later.",
};

/** Text for an error code from Discord, Google or email code sign-in. */
export function legacySignInErrorMessage(code: string) {
  return LEGACY_SIGN_IN_MESSAGES[code] ?? FALLBACK;
}

const STEAM_LINK_MESSAGES: Record<string, string> = {
  link_session_mismatch:
    "You were signed in to a different account when Steam answered. Try again.",
  steam_already_linked: "This account already has a different Steam account.",
  steam_unavailable: "Steam didn't answer. Try again in a few minutes.",
  stale_nonce: "The Steam sign-in took too long. Try again.",
};

/** Text for an error code the Steam link callback sends back. */
export function steamLinkErrorMessage(code: string, username?: string | null) {
  if (code === "account_already_linked_to_different_user") {
    return username
      ? `This Steam account is already linked to @${username}. Sign in with Steam to use that account.`
      : "This Steam account is already linked to another account. Sign in with Steam to use that account.";
  }
  return STEAM_LINK_MESSAGES[code] ?? FALLBACK;
}
