// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useConsentTool } from "./use-consent-tool";

describe("useConsentTool", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    window.__tcfapi = undefined;
  });

  it("notices a consent tool that loads after the fallback", () => {
    const { result } = renderHook(() => useConsentTool());
    expect(result.current).toBeNull();

    act(() => vi.advanceTimersByTime(6000));
    expect(result.current).toBe(false);

    window.__tcfapi = vi.fn() as Window["__tcfapi"];
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current).toBe(true);
  });

  it("stops checking after a minute", () => {
    renderHook(() => useConsentTool());
    act(() => vi.advanceTimersByTime(61_000));
    expect(vi.getTimerCount()).toBe(0);
  });
});
