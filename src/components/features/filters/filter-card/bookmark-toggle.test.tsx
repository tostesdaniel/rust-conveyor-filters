// @vitest-environment jsdom
import type { AppRouter } from "@/server/api/root";
import { api } from "@/trpc/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { TRPCLink } from "@trpc/client";
import { observable } from "@trpc/server/observable";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";

import { BookmarkToggle } from "./bookmark-toggle";

vi.mock("@clerk/nextjs", () => ({
  useUser: () => ({ isLoaded: true, isSignedIn: true }),
}));
vi.mock("@/utils/rybbit", () => ({ trackEvent: vi.fn() }));

let bookmarkedIds: number[];
let requests: string[];

const fakeServer: TRPCLink<AppRouter> =
  () =>
  ({ op }) =>
    observable((observer) => {
      requests.push(op.path);
      let data: unknown = [...bookmarkedIds];
      if (op.path === "bookmark.toggle") {
        const { filterId } = op.input as { filterId: number };
        const bookmarked = !bookmarkedIds.includes(filterId);
        bookmarkedIds = bookmarked
          ? [...bookmarkedIds, filterId]
          : bookmarkedIds.filter((id) => id !== filterId);
        data = { bookmarked };
      }
      observer.next({ result: { type: "data", data } });
      observer.complete();
    });

function renderToggles(...filterIds: number[]) {
  const queryClient = new QueryClient();
  const client = api.createClient({ links: [fakeServer] });
  render(
    <QueryClientProvider client={queryClient}>
      <api.Provider client={client} queryClient={queryClient}>
        <TooltipProvider>
          {filterIds.map((id) => (
            <BookmarkToggle key={id} filterId={id} />
          ))}
        </TooltipProvider>
      </api.Provider>
    </QueryClientProvider>,
  );
  return screen.getAllByRole("button", { name: "Bookmark filter" });
}

beforeEach(() => {
  localStorage.clear();
  bookmarkedIds = [1];
  requests = [];
});

describe("BookmarkToggle", () => {
  it("marks only bookmarked filters, from one request for ids", async () => {
    const [first, second] = renderToggles(1, 2);

    await waitFor(() => expect(first).toHaveAttribute("aria-pressed", "true"));
    expect(second).toHaveAttribute("aria-pressed", "false");
    expect(requests).toEqual(["bookmark.getIds"]);
  });

  it("stays bookmarked after the refetch that follows a click", async () => {
    const [, second] = renderToggles(1, 2);
    await waitFor(() => expect(requests).toEqual(["bookmark.getIds"]));

    fireEvent.click(second);

    await waitFor(() =>
      expect(requests).toEqual([
        "bookmark.getIds",
        "bookmark.toggle",
        "bookmark.getIds",
      ]),
    );
    await waitFor(() => expect(second).toHaveAttribute("aria-pressed", "true"));
  });
});
