// @vitest-environment jsdom
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ConsentSync } from "./consent-sync";

function mountWith(eventStatus: string, granted: boolean, mayStore = true) {
  window.__tcfapi = ((
    command: string,
    _version: number,
    cb: (...args: unknown[]) => void,
  ) => {
    if (command === "addEventListener")
      cb({ eventStatus, purpose: { consents: { 1: mayStore } } }, true);
    else cb(granted);
  }) as Window["__tcfapi"];
  render(<ConsentSync />);
  act(() => vi.advanceTimersByTime(6000));
  act(() => vi.runOnlyPendingTimers());
  return (window.dataLayer ?? []).map((entry) =>
    Array.from(entry as IArguments),
  );
}

describe("ConsentSync", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.dataLayer = undefined;
  });

  afterEach(() => {
    vi.useRealTimers();
    window.__tcfapi = undefined;
  });

  it("grants analytics when the visitor agreed", () => {
    expect(mountWith("useractioncomplete", true)).toEqual([
      ["consent", "update", { analytics_storage: "granted" }],
    ]);
  });

  it("denies analytics when the visitor declined", () => {
    expect(mountWith("useractioncomplete", false)).toEqual([
      ["consent", "update", { analytics_storage: "denied" }],
    ]);
  });

  it("reads a choice that is saved just after the event", () => {
    let saved = false;
    window.__tcfapi = ((
      command: string,
      _version: number,
      cb: (...args: unknown[]) => void,
    ) => {
      if (command === "addEventListener") {
        cb(
          {
            eventStatus: "useractioncomplete",
            purpose: { consents: { 1: true } },
          },
          true,
        );
        saved = true;
      } else cb(saved);
    }) as Window["__tcfapi"];
    render(<ConsentSync />);
    act(() => vi.advanceTimersByTime(6000));
    act(() => vi.runOnlyPendingTimers());
    expect(Array.from(window.dataLayer?.[0] as IArguments)).toEqual([
      "consent",
      "update",
      { analytics_storage: "granted" },
    ]);
  });

  it("denies analytics when the visitor later rejects everything", () => {
    expect(mountWith("useractioncomplete", true, false)).toEqual([
      ["consent", "update", { analytics_storage: "denied" }],
    ]);
  });

  it("waits while the consent tool is still open", () => {
    expect(mountWith("cmpuishown", true)).toEqual([]);
  });
});
