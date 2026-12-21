// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ANALYTICS_OPT_OUT_KEY, GA_ID, PRIVACY_BOOTSTRAP } from "./bootstrap";

function run(gpc = false) {
  vi.stubGlobal("navigator", { globalPrivacyControl: gpc });
  window.dataLayer = undefined;
  delete (window as never)[`ga-disable-${GA_ID}`];
  new Function(PRIVACY_BOOTSTRAP)();
  return (window.dataLayer as unknown as IArguments[]).map((entry) =>
    Array.from(entry),
  );
}

describe("PRIVACY_BOOTSTRAP", () => {
  beforeEach(() => {
    localStorage.clear();
    document.cookie = "CCPAOPTOUT=; path=/; max-age=0";
  });

  it("denies analytics by default in the EEA, UK and Switzerland only", () => {
    const [entry, ...rest] = run();

    expect(rest).toEqual([]);
    expect(entry).toEqual([
      "consent",
      "default",
      expect.objectContaining({
        analytics_storage: "denied",
        region: expect.arrayContaining(["DE", "FR", "GB", "CH"]),
      }),
    ]);
  });

  it("opts out of ad sales when the browser sends Global Privacy Control", () => {
    expect(run(true)).toHaveLength(2);
    expect(document.cookie).toContain("CCPAOPTOUT=1");
  });

  it("sets no opt-out cookie without Global Privacy Control", () => {
    run();
    expect(document.cookie).not.toContain("CCPAOPTOUT");
  });

  it("replaces an existing Rybbit visitor ID", () => {
    localStorage.setItem("rybbit-visitor-id", "4f0c-unique");
    run();
    expect(localStorage.getItem("rybbit-visitor-id")).toBe("none");
  });

  it("disables Google Analytics for visitors who opted out", () => {
    localStorage.setItem(ANALYTICS_OPT_OUT_KEY, "1");
    run();
    expect((window as never)[`ga-disable-${GA_ID}`]).toBe(true);
    expect(localStorage.getItem("rybbit-visitor-id")).toBeNull();
  });
});
