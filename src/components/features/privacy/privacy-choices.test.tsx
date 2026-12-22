// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PrivacyChoices } from "./privacy-choices";

const mocks = vi.hoisted(() => ({ error: vi.fn() }));

vi.mock("sonner", () => ({ toast: { error: mocks.error } }));

describe("PrivacyChoices", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("keeps the switch on and says so when the choice can't be saved", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    render(<PrivacyChoices />);
    const analytics = screen.getByRole("switch");
    fireEvent.click(analytics);
    expect(mocks.error).toHaveBeenCalledOnce();
    expect(analytics.getAttribute("aria-checked")).toBe("true");
  });
});
