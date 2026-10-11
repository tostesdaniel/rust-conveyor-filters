export const USERNAME_MIN_LENGTH = 4;
export const USERNAME_MAX_LENGTH = 64;

const SUGGESTION_MAX_LENGTH = 20;
const FALLBACK_USERNAME = "player";

export const RESERVED_USERNAMES = new Set([
  "account",
  "admin",
  "administrator",
  "anonymous",
  "deleted",
  "discord",
  "everyone",
  "filters",
  "google",
  "help",
  "login",
  "logout",
  "moderator",
  "null",
  "official",
  "player",
  "profile",
  "root",
  "settings",
  "sign-in",
  "sign-up",
  "signin",
  "signup",
  "staff",
  "steam",
  "support",
  "system",
  "undefined",
  "user",
  "users",
  "welcome",
]);

export function isValidUsername(username: string) {
  return (
    /^[a-z0-9_-]+$/.test(username) &&
    username.length >= USERNAME_MIN_LENGTH &&
    username.length <= USERNAME_MAX_LENGTH &&
    !/^\d+$/.test(username) &&
    !RESERVED_USERNAMES.has(username)
  );
}

/** The Username offered to a new Steam user, before any collision suffix. */
export function suggestUsername(source: {
  customUrl: string | null;
  persona: string | null;
}) {
  const base = (source.customUrl || source.persona || "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SUGGESTION_MAX_LENGTH)
    .replace(/-+$/, "");

  if (base.length < USERNAME_MIN_LENGTH || /^\d+$/.test(base)) {
    return FALLBACK_USERNAME;
  }
  return base;
}

export function withRandomSuffix(username: string) {
  const digits = String(Math.floor(Math.random() * 10_000)).padStart(4, "0");
  return `${username}-${digits}`;
}
