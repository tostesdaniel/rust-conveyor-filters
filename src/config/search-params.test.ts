import { describe, expect, it } from "vitest";

import {
  MAX_BROWSE_ITEMS,
  MAX_SEARCH_LENGTH,
  searchParams,
  serializeShareLink,
} from "./search-params";

describe("browse search params", () => {
  it("caps the item list and drops duplicates", () => {
    expect(searchParams.items.parse("a,b,a,c,d,e,f,g")).toEqual(
      ["a", "b", "c", "d", "e", "f", "g"].slice(0, MAX_BROWSE_ITEMS),
    );
  });

  it("treats an empty list as missing", () => {
    expect(searchParams.items.parse("")).toBeNull();
  });

  it("drops unknown categories", () => {
    expect(searchParams.categories.parse("Weapons,Nope")).toEqual(["Weapons"]);
  });

  it("truncates long searches to what the API accepts", () => {
    expect(searchParams.search.parse("x".repeat(500))).toHaveLength(
      MAX_SEARCH_LENGTH,
    );
  });

  it("round-trips a list through serialize and parse", () => {
    const value = ["Rifle Body", "Gears"];
    expect(
      searchParams.items.parse(searchParams.items.serialize(value)),
    ).toEqual(value);
  });
});

describe("serializeShareLink", () => {
  it("adds the sharer when there is one", () => {
    expect(
      serializeShareLink("https://example.com/filters", {
        share: 42,
        by: "tostt",
      }),
    ).toBe("https://example.com/filters?share=42&by=tostt");
  });

  it("leaves out a missing sharer", () => {
    expect(
      serializeShareLink("https://example.com/filters", {
        share: 42,
        by: null,
      }),
    ).toBe("https://example.com/filters?share=42");
  });
});
