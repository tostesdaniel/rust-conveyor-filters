import { ANALYTICS_OPT_OUT_KEY, GA_ID } from "./bootstrap";

export function isAnalyticsOptedOut(): boolean {
  try {
    return localStorage.getItem(ANALYTICS_OPT_OUT_KEY) !== null;
  } catch {
    return false;
  }
}

/** False if the browser blocks storage. Trackers need a reload to see the choice. */
export function setAnalyticsOptOut(optOut: boolean): boolean {
  try {
    if (!optOut) {
      localStorage.removeItem(ANALYTICS_OPT_OUT_KEY);
      return true;
    }
    localStorage.setItem(ANALYTICS_OPT_OUT_KEY, "1");
    localStorage.removeItem("rybbit-visitor-id");
  } catch {
    return false;
  }

  const domain = location.hostname.replace(/^www\./, "");
  for (const name of ["_ga", `_ga_${GA_ID.slice(2)}`]) {
    document.cookie = `${name}=; path=/; max-age=0`;
    document.cookie = `${name}=; path=/; max-age=0; domain=.${domain}`;
  }
  return true;
}
