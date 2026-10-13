const VERIFY_EMAIL_MESSAGES: Record<string, string> = {
  EMAIL_BELONGS_TO_ANOTHER_ACCOUNT:
    "This email belongs to another account. Use a different one.",
  EMAIL_ALREADY_VERIFIED: "This email is already verified.",
  INVALID_EMAIL: "Enter a valid email address.",
  TOO_MANY_CODE_REQUESTS:
    "Too many codes were sent to this address. Try again later.",
  INVALID_OTP: "That code is wrong. Check the email and try again.",
  OTP_EXPIRED: "That code has expired. Send a new one.",
  TOO_MANY_ATTEMPTS: "Too many wrong codes. Send a new one.",
};

/** Text for an error from sending or confirming an email verification code. */
export function verifyEmailErrorMessage(error: {
  code?: string;
  message?: string;
}) {
  return (
    VERIFY_EMAIL_MESSAGES[error.code ?? ""] ??
    error.message ??
    "Something went wrong. Try again."
  );
}
