/** Deletion needs a session younger than this. */
export const FRESH_SESSION_SECONDS = 24 * 60 * 60;

/** Deletion is confirmed in the dialog, so the emailed-link step is never used. */
export const UNUSED_DELETION_PATHS = ["/delete-user/callback"];

export const DELETION_ERROR_CODES = {
  SUBSCRIPTION_ACTIVE:
    "Cancel your subscription first. You can delete your account once its paid period ends.",
} as const;

export function isFreshSession(createdAt: Date | string, now = Date.now()) {
  return now - new Date(createdAt).getTime() < FRESH_SESSION_SECONDS * 1000;
}

export function deleteAccountErrorMessage(code: string | undefined) {
  if (code === "SUBSCRIPTION_ACTIVE") {
    return DELETION_ERROR_CODES.SUBSCRIPTION_ACTIVE;
  }
  if (code === "SESSION_EXPIRED") {
    return "Sign in with Steam again to delete your account.";
  }
  return "Something went wrong. Try again.";
}
