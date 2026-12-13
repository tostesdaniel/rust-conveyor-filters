import {
  createFilterRequestSchema,
  createFilterSchema,
  updateFilterSchema,
} from "@/schemas/filterFormSchema";
import { describe, expect, it } from "vitest";

import { MAX_FILTER_ITEMS, MAX_ITEM_AMOUNT } from "@/config/constants";

function item(itemId: number, extra: Record<string, unknown> = {}) {
  return {
    itemId,
    name: `item-${itemId}`,
    imagePath: `items/${itemId}`,
    max: 0,
    buffer: 0,
    min: 0,
    ...extra,
  };
}

function categoryRow(categoryId: number) {
  return {
    name: `category-${categoryId}`,
    categoryId,
    max: 0,
    buffer: 0,
    min: 0,
  };
}

function validFilter(overrides: Record<string, unknown> = {}) {
  return {
    name: "My Filter",
    description: "A perfectly ordinary description",
    imagePath: "images/filter.png",
    category: { categoryId: null, subCategoryId: null },
    items: [item(1)],
    ...overrides,
  };
}

describe("createFilterSchema", () => {
  it("accepts a filter with the minimum required fields", () => {
    const result = createFilterSchema.safeParse(validFilter());
    expect(result.success).toBe(true);
  });

  it("trims the name before checking its length", () => {
    expect(
      createFilterSchema.parse(validFilter({ name: "  Ore  " })).name,
    ).toBe("Ore");
    expect(
      createFilterSchema.safeParse(validFilter({ name: "     " })).success,
    ).toBe(false);
  });

  it.each([-1, 1.5, MAX_ITEM_AMOUNT + 1])(
    "rejects %d as an item amount",
    (amount) => {
      const items = [item(1, { max: amount })];
      expect(createFilterSchema.safeParse(validFilter({ items })).success).toBe(
        false,
      );
    },
  );

  it("fills in the defaults the form reads back", () => {
    const result = createFilterSchema.parse(validFilter());
    expect(result.category).toEqual({ categoryId: null, subCategoryId: null });
  });

  // Must stay undefined: updateFilter reads a present false as "make private".
  it("leaves an omitted isPublic undefined rather than defaulting it", () => {
    expect(createFilterSchema.parse(validFilter()).isPublic).toBeUndefined();
    expect(
      createFilterSchema.parse(validFilter({ isPublic: true })).isPublic,
    ).toBe(true);
  });

  it("allows an empty description but not a one-character one", () => {
    expect(
      createFilterSchema.safeParse(validFilter({ description: "" })).success,
    ).toBe(true);
    expect(
      createFilterSchema.safeParse(validFilter({ description: "x" })).success,
    ).toBe(false);
  });

  it("rejects a name shorter than two characters", () => {
    const result = createFilterSchema.safeParse(validFilter({ name: "x" }));
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(
      "Name must be at least 2 characters long",
    );
  });

  it("requires an image", () => {
    const result = createFilterSchema.safeParse(validFilter({ imagePath: "" }));
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("You must select an image");
  });

  describe("item array refinements", () => {
    it("requires at least one item", () => {
      const result = createFilterSchema.safeParse(validFilter({ items: [] }));
      expect(result.success).toBe(false);
      expect(result.error?.issues.map((i) => i.message)).toContain(
        "You must have at least 1 item",
      );
    });

    it("caps the item count", () => {
      const items = Array.from({ length: MAX_FILTER_ITEMS + 1 }, (_, i) =>
        item(i + 1),
      );
      const result = createFilterSchema.safeParse(validFilter({ items }));
      expect(result.success).toBe(false);
      expect(result.error?.issues.map((i) => i.message)).toContain(
        `You cannot have more than ${MAX_FILTER_ITEMS} items`,
      );
    });

    it("rejects duplicate item ids", () => {
      const result = createFilterSchema.safeParse(
        validFilter({ items: [item(1), item(1)] }),
      );
      expect(result.success).toBe(false);
      expect(result.error?.issues.map((i) => i.message)).toContain(
        "No duplicate items allowed",
      );
    });

    it("rejects duplicate category ids", () => {
      const result = createFilterSchema.safeParse(
        validFilter({ items: [categoryRow(3), categoryRow(3)] }),
      );
      expect(result.success).toBe(false);
      expect(result.error?.issues.map((i) => i.message)).toContain(
        "No duplicate items allowed",
      );
    });

    it("allows an item and a category that share a numeric id", () => {
      const result = createFilterSchema.safeParse(
        validFilter({ items: [item(3), categoryRow(3)] }),
      );
      expect(result.success).toBe(true);
    });
  });

  describe("Latin-character check on public filters", () => {
    const cyrillic = "Мой фильтр";

    it("flags a non-Latin name with a custom issue on the name path", () => {
      const result = createFilterSchema.safeParse(
        validFilter({ isPublic: true, name: cyrillic }),
      );
      expect(result.success).toBe(false);
      const issue = result.error?.issues.find(
        (i) => i.path.join(".") === "name",
      );
      expect(issue?.code).toBe("custom");
      expect(issue?.message).toMatch(/English letters only/);
    });

    it("flags a non-Latin description on the description path", () => {
      const result = createFilterSchema.safeParse(
        validFilter({ isPublic: true, description: cyrillic }),
      );
      expect(result.success).toBe(false);
      const issue = result.error?.issues.find(
        (i) => i.path.join(".") === "description",
      );
      expect(issue?.code).toBe("custom");
    });

    it("reports both fields at once when both are non-Latin", () => {
      const result = createFilterSchema.safeParse(
        validFilter({ isPublic: true, name: cyrillic, description: cyrillic }),
      );
      expect(result.success).toBe(false);
      expect(result.error?.issues.map((i) => i.path.join("."))).toEqual(
        expect.arrayContaining(["name", "description"]),
      );
    });

    it("leaves private filters alone", () => {
      const result = createFilterSchema.safeParse(
        validFilter({ isPublic: false, name: cyrillic, description: cyrillic }),
      );
      expect(result.success).toBe(true);
    });
  });

  it("accepts an optional fork source id but rejects a non-positive one", () => {
    expect(
      createFilterSchema.safeParse(validFilter({ forkedFromId: 12 })).success,
    ).toBe(true);
    expect(
      createFilterSchema.safeParse(validFilter({ forkedFromId: 0 })).success,
    ).toBe(false);
  });
});

describe("Output container", () => {
  it("is optional and stays undefined when omitted", () => {
    const result = createFilterSchema.parse(validFilter());
    expect(result.outputContainer).toBeUndefined();
  });

  it("accepts null, which means the card is off", () => {
    const result = createFilterSchema.parse(
      validFilter({ outputContainer: null }),
    );
    expect(result.outputContainer).toBeNull();
  });

  it("accepts a container from the container table", () => {
    const result = createFilterSchema.parse(
      validFilter({ outputContainer: "box.wooden.large" }),
    );
    expect(result.outputContainer).toBe("box.wooden.large");
  });

  it("rejects an item that isn't in the container table", () => {
    expect(
      createFilterSchema.safeParse(validFilter({ outputContainer: "rifle.ak" }))
        .success,
    ).toBe(false);
  });

  it("is left out of a partial update that doesn't mention it", () => {
    const result = updateFilterSchema.parse({ name: "Renamed" });
    expect(result).not.toHaveProperty("outputContainer");
  });

  it("can be cleared or switched by an update", () => {
    expect(updateFilterSchema.parse({ outputContainer: null })).toEqual({
      outputContainer: null,
    });
    expect(updateFilterSchema.parse({ outputContainer: "box.wooden" })).toEqual(
      { outputContainer: "box.wooden" },
    );
  });
});

describe("createFilterRequestSchema", () => {
  it("accepts a known sort and leaves it optional", () => {
    expect(
      createFilterRequestSchema.parse(validFilter({ sort: "dateDesc" })).sort,
    ).toBe("dateDesc");
    expect(createFilterRequestSchema.parse(validFilter()).sort).toBeUndefined();
  });

  it("rejects an unknown sort", () => {
    const result = createFilterRequestSchema.safeParse(
      validFilter({ sort: "random" }),
    );
    expect(result.success).toBe(false);
  });

  it("keeps the Latin-character check on public filters", () => {
    const result = createFilterRequestSchema.safeParse(
      validFilter({ isPublic: true, name: "Фильтр", sort: "nameAsc" }),
    );
    expect(result.success).toBe(false);
  });
});

describe("updateFilterSchema", () => {
  it("accepts a single field without the rest", () => {
    const result = updateFilterSchema.safeParse({ name: "Renamed" });
    expect(result.success).toBe(true);
  });

  it("still validates the fields that are present", () => {
    const result = updateFilterSchema.safeParse({ name: "x" });
    expect(result.success).toBe(false);
  });

  it("skips the Latin-character check that create applies", () => {
    const result = updateFilterSchema.safeParse({
      name: "Мой фильтр",
      isPublic: true,
    });
    expect(result.success).toBe(true);
  });
});
