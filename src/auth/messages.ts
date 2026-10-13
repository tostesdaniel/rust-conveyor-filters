export const GENERIC_ERROR_MESSAGE = "Something went wrong. Try again.";

export function messageFor(
  messages: Readonly<Record<string, string>>,
  code: string | null | undefined,
  fallback = GENERIC_ERROR_MESSAGE,
) {
  return messages[code ?? ""] ?? fallback;
}
