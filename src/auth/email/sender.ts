export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}

export const RESEND_EMAILS_URL = "https://api.resend.com/emails";

export function createResendSender(options: {
  apiKey: string;
  from: string;
  fetch?: typeof fetch;
}): EmailSender {
  const send = options.fetch ?? fetch;
  return {
    async send(message) {
      const response = await send(RESEND_EMAILS_URL, {
        method: "POST",
        headers: {
          authorization: `Bearer ${options.apiKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          from: options.from,
          to: [message.to],
          subject: message.subject,
          text: message.text,
          html: message.html,
        }),
      });
      if (!response.ok) {
        throw new Error(
          `Resend refused the email (${response.status}): ${await response.text()}`,
        );
      }
    },
  };
}

export function createConsoleSender(
  log: (line: string) => void = console.info,
): EmailSender {
  return {
    async send(message) {
      log(`[email] to ${message.to}: ${message.subject}\n${message.text}`);
    },
  };
}

/** Resend when `RESEND_API_KEY` is set; otherwise the console, outside production only. */
export function emailSenderFromEnv(
  env: Record<string, string | undefined> = process.env,
): EmailSender {
  const apiKey = env.RESEND_API_KEY;
  const from = env.EMAIL_FROM;
  if (apiKey) {
    if (!from) throw new Error("EMAIL_FROM must be set with RESEND_API_KEY");
    return createResendSender({ apiKey, from });
  }
  if (env.NODE_ENV !== "production") return createConsoleSender();
  return {
    async send() {
      throw new Error("RESEND_API_KEY is not set, so no email can be sent");
    },
  };
}
