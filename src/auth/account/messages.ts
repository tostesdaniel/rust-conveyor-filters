const FALLBACK = "Something went wrong. Try again.";

const DISCORD_LINK_MESSAGES: Record<string, string> = {
  account_already_linked_to_different_user:
    "This Discord account is already linked to another Rust Conveyor Filters account. Unlink it there first.",
  access_denied: "Linking Discord was cancelled.",
  DISCORD_ALREADY_LINKED: "Unlink your Discord account first.",
  DISCORD_NOT_LINKED: "No Discord account is linked.",
};

/** Text for an error code from linking or unlinking Discord. */
export function discordLinkErrorMessage(code: string) {
  return DISCORD_LINK_MESSAGES[code] ?? FALLBACK;
}
