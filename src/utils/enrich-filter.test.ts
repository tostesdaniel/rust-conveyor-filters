import { getAuthorsByIds, type AuthorSummary } from "@/services/users";
import { enrichWithAuthor } from "@/utils/enrich-filter";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { BadgeType } from "@/types/badges";
import type { ConveyorFilter } from "@/types/filter";

vi.mock("@/services/users", () => ({ getAuthorsByIds: vi.fn() }));

const filterBy = (id: number, authorId: string) =>
  ({ id, authorId }) as unknown as ConveyorFilter;

const author = (summary: Partial<AuthorSummary> & { id: string }) => ({
  username: null,
  displayName: null,
  badges: [],
  ...summary,
});

describe("enrichWithAuthor", () => {
  beforeEach(() => {
    vi.mocked(getAuthorsByIds).mockReset();
  });

  it("adds each author's Display name, Username and badges", async () => {
    vi.mocked(getAuthorsByIds).mockResolvedValue(
      new Map([
        [
          "user_a",
          author({
            id: "user_a",
            username: "alice",
            displayName: "Alice#1",
            badges: [BadgeType.SUPPORTER],
          }),
        ],
      ]),
    );

    const [enriched] = await enrichWithAuthor([filterBy(1, "user_a")]);

    expect(enriched).toMatchObject({
      id: 1,
      author: "Alice#1",
      creatorUsername: "alice",
      badges: [BadgeType.SUPPORTER],
    });
  });

  it("asks for each author once", async () => {
    vi.mocked(getAuthorsByIds).mockResolvedValue(new Map());

    await enrichWithAuthor([
      filterBy(1, "user_a"),
      filterBy(2, "user_a"),
      filterBy(3, "user_b"),
    ]);

    expect(getAuthorsByIds).toHaveBeenCalledWith(["user_a", "user_b"]);
  });

  it("leaves the author empty when the user is missing", async () => {
    vi.mocked(getAuthorsByIds).mockResolvedValue(new Map());

    const [enriched] = await enrichWithAuthor([filterBy(1, "user_gone")]);

    expect(enriched).toMatchObject({
      author: null,
      creatorUsername: null,
      badges: [],
    });
  });

  it("still returns the filters when the user lookup fails", async () => {
    vi.mocked(getAuthorsByIds).mockRejectedValue(new Error("down"));

    const enriched = await enrichWithAuthor([filterBy(1, "user_a")]);

    expect(enriched).toEqual([
      {
        id: 1,
        authorId: "user_a",
        author: null,
        creatorUsername: null,
        badges: [],
      },
    ]);
  });
});
