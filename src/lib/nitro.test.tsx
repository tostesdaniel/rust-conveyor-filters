// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Nitro } from "./nitro";

vi.mock("next/script", () => ({
  default: ({ src }: { src?: string }) =>
    src ? <i data-testid='ads-script' /> : null,
}));

describe("Nitro", () => {
  afterEach(() => {
    document.documentElement.removeAttribute("data-ad-free");
  });

  it("loads ads once a stale ad-free hint is cleared", async () => {
    document.documentElement.setAttribute("data-ad-free", "");
    render(<Nitro />);
    expect(screen.queryByTestId("ads-script")).toBeNull();

    await act(async () => {
      document.documentElement.removeAttribute("data-ad-free");
    });
    expect(screen.queryByTestId("ads-script")).not.toBeNull();
  });
});
