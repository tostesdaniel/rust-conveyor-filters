import { ANALYTICS_OPT_OUT_KEY, GA_ID } from "./bootstrap";

export function isAnalyticsOptedOut(): boolean {
  try {
    return localStorage.getItem(ANALYTICS_OPT_OUT_KEY) !== null;
  } catch {
    return false;
  }
}

/** Both trackers read the choice while loading, so reload the page after this. */
export function setAnalyticsOptOut(optOut: boolean) {
  if (!optOut) {
    localStorage.removeItem(ANALYTICS_OPT_OUT_KEY);
    return;
  }

  localStorage.setItem(ANALYTICS_OPT_OUT_KEY, "1");
  localStorage.removeItem("rybbit-visitor-id");

  const domain = location.hostname.replace(/^www\./, "");
  for (const name of ["_ga", `_ga_${GA_ID.slice(2)}`]) {
    document.cookie = `${name}=; path=/; max-age=0`;
    document.cookie = `${name}=; path=/; max-age=0; domain=.${domain}`;
  }
}
