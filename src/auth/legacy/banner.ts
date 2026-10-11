const BANNER_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export type LegacyBannerViewer =
  | "loading"
  | "signed-out"
  | "needs-steam"
  | "has-steam";

/** Parses the configured end of Legacy sign-in, an ISO date. */
export function legacySignInEndDate(value: string | undefined) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function showLegacySignInBanner(
  endsAt: Date | null,
  viewer: LegacyBannerViewer,
) {
  if (!endsAt || (viewer !== "signed-out" && viewer !== "needs-steam")) {
    return false;
  }
  const left = endsAt.getTime() - Date.now();
  return left > 0 && left <= BANNER_DAYS * DAY_MS;
}
