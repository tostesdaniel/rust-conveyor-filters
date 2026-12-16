import { describe, expect, it } from "vitest";

import { usernameProblem } from "./username";

describe("usernameProblem", () => {
  it.each([
    ["rusty_raider-42", null],
    ["Rusty", "characters"],
    ["rusty raider", "characters"],
    ["abc", "too_short"],
    ["a".repeat(65), "too_long"],
    ["12345678", "all_digits"],
    ["admin", "reserved"],
    ["", "too_short"],
  ])("%j gives %s", (username, problem) => {
    expect(usernameProblem(username)).toBe(problem);
  });
});
