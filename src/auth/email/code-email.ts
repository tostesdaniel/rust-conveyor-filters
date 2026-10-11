import type { EmailMessage } from "./sender";

export type CodePurpose = "sign-in" | "verify-email";

const SITE_NAME = "Rust Conveyor Filters";

export function codeEmail(options: {
  to: string;
  code: string;
  purpose: CodePurpose;
  expiresInMinutes: number;
}): EmailMessage {
  const { to, code, purpose, expiresInMinutes } = options;
  const subject =
    purpose === "sign-in"
      ? `Your ${SITE_NAME} sign-in code`
      : `Your ${SITE_NAME} email verification code`;
  const intro =
    purpose === "sign-in"
      ? `Use this code to sign in to ${SITE_NAME}:`
      : `Use this code to verify this email address on ${SITE_NAME}:`;
  const expiry = `The code expires in ${expiresInMinutes} minutes.`;
  const ignore = "If you didn't ask for this code, you can ignore this email.";

  return {
    to,
    subject,
    text: `${intro}\n\n${code}\n\n${expiry}\n\n${ignore}\n`,
    html: [
      `<p>${intro}</p>`,
      `<p style="font-size:28px;font-weight:bold;letter-spacing:4px;font-family:monospace">${code}</p>`,
      `<p>${expiry}</p>`,
      `<p style="color:#666">${ignore}</p>`,
    ].join("\n"),
  };
}
