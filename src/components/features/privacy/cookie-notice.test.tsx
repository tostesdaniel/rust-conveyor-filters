// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CookieNotice } from "./cookie-notice";

const mocks = vi.hoisted(() => ({
  hasConsentTool: false as boolean | null,
  toast: Object.assign(vi.fn(), { dismiss: vi.fn() }),
}));

vi.mock("sonner", () => ({ toast: mocks.toast, Toaster: () => null }));
vi.mock("@/hooks/use-consent-tool", () => ({
  useConsentTool: () => mocks.hasConsentTool,
}));

describe("CookieNotice", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mocks.hasConsentTool = false;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("stays hidden once it was closed", () => {
    localStorage.setItem("cookie-notice-v1", "1");
    render(<CookieNotice />);
    expect(mocks.toast).not.toHaveBeenCalled();
  });

  it("shows when the browser blocks storage", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    render(<CookieNotice />);
    expect(mocks.toast).toHaveBeenCalledOnce();
  });

  it("closes when the consent tool loads late", () => {
    const { rerender } = render(<CookieNotice />);
    mocks.hasConsentTool = true;
    rerender(<CookieNotice />);
    expect(mocks.toast.dismiss).toHaveBeenCalledWith("cookie-notice");
  });
});
