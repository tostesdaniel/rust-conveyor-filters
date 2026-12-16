import { describe, expect, it } from "vitest";

import { safeCallbackPath } from "./messages";

describe("safeCallbackPath", () => {
  it.each(["/my-filters", "/filters?sort=popular", "/"])(
    "keeps the site path %s",
    (target) => {
      expect(safeCallbackPath(target, "/my-filters")).toBe(target);
    },
  );

  it.each([
    null,
    "",
    "https://evil.example/",
    "//evil.example/",
    "/\\evil.example/",
    "my-filters",
  ])("falls back for %s", (target) => {
    expect(safeCallbackPath(target, "/my-filters")).toBe("/my-filters");
  });
});
