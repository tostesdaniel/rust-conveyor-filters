import { STEAM_PLAYER_SUMMARIES_URL } from "./openid";

export interface SteamProfile {
  persona: string;
  avatarUrl: string | null;
  /** The name in a steamcommunity.com/id/<name> profile URL, when one is set. */
  customUrl: string | null;
}

const CUSTOM_URL_PATTERN = /^https:\/\/steamcommunity\.com\/id\/([^/]+)\/?$/;

/** Resolves null on any failure, so sign-in never depends on this call. */
export async function fetchSteamProfile(
  steamId: string,
  options: { apiKey: string; fetch: typeof fetch; timeoutMs: number },
): Promise<SteamProfile | null> {
  try {
    const url = new URL(STEAM_PLAYER_SUMMARIES_URL);
    url.searchParams.set("steamids", steamId);
    const response = await options.fetch(url, {
      headers: { "x-webapi-key": options.apiKey },
      redirect: "error",
      signal: AbortSignal.timeout(options.timeoutMs),
    });
    if (!response.ok) return null;

    const body = (await response.json()) as {
      response?: { players?: Record<string, unknown>[] };
    };
    const player = body.response?.players?.find((p) => p.steamid === steamId);
    if (!player || typeof player.personaname !== "string") return null;

    const avatar = player.avatarfull;
    const profileUrl =
      typeof player.profileurl === "string" ? player.profileurl : "";
    return {
      persona: player.personaname,
      avatarUrl:
        typeof avatar === "string" && avatar.startsWith("https://")
          ? avatar
          : null,
      customUrl: CUSTOM_URL_PATTERN.exec(profileUrl)?.[1] ?? null,
    };
  } catch {
    return null;
  }
}
