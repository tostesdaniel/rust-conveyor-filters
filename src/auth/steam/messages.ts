const FALLBACK = "Steam sign-in didn't work. Try again.";

const STEAM_SIGN_IN_MESSAGES: Record<string, string> = {
  steam_unavailable: "Steam didn't answer. Try again in a few minutes.",
  stale_nonce: "The Steam sign-in took too long. Try again.",
  BANNED_USER: "This account has been banned.",
};

/** Text for an error code the Steam sign-in callback sends back. */
export function steamSignInErrorMessage(code: string) {
  return STEAM_SIGN_IN_MESSAGES[code] ?? FALLBACK;
}

/** The redirect target if it is a path on this site, otherwise the fallback. */
export function safeCallbackPath(target: string | null, fallback: string) {
  return target && /^\/(?![/\\])/.test(target) ? target : fallback;
}
