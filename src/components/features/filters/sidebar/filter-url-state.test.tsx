// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  withNuqsTestingAdapter,
  type OnUrlUpdateFunction,
} from "nuqs/adapters/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SidebarProvider } from "@/components/ui/sidebar";

import { CategorySelection } from "./category-selection";
import { ClearFiltersButton } from "./clear-filters-button";

vi.mock("@/utils/rybbit", () => ({ trackEvent: vi.fn() }));

beforeEach(() => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
});

afterEach(cleanup);

function renderWithUrl(
  ui: React.ReactNode,
  searchParams: string,
  onUrlUpdate: OnUrlUpdateFunction,
) {
  const Adapter = withNuqsTestingAdapter({ searchParams, onUrlUpdate });
  return render(
    <Adapter>
      <SidebarProvider>{ui}</SidebarProvider>
    </Adapter>,
  );
}

describe("browse filter URL state", () => {
  it("removes the categories key when the last category is unticked", async () => {
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderWithUrl(<CategorySelection />, "?categories=Weapons", onUrlUpdate);

    fireEvent.click(screen.getByText("Weapons"));

    await vi.waitFor(() => expect(onUrlUpdate).toHaveBeenCalled());
    expect(onUrlUpdate.mock.lastCall?.[0].queryString).toBe("");
  });

  it("clears every browse param without a server round trip", async () => {
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderWithUrl(
      <ClearFiltersButton />,
      "?q=box&sort=new&categories=Weapons&items=Gears",
      onUrlUpdate,
    );

    fireEvent.click(screen.getByRole("button", { name: /clear filters/i }));

    await vi.waitFor(() => expect(onUrlUpdate).toHaveBeenCalled());
    const update = onUrlUpdate.mock.lastCall?.[0];
    expect(update?.queryString).toBe("");
    expect(update?.options.shallow).not.toBe(false);
  });
});
