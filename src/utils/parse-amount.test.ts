import { parseAmount, toItemAmount } from "@/utils/parse-amount";
import { describe, expect, it } from "vitest";

import { MAX_ITEM_AMOUNT } from "@/config/constants";

describe("parseAmount", () => {
  it.each([
    ["", 0],
    ["0", 0],
    ["007", 7],
    ["5000", 5000],
    ["5k", 5000],
    ["10K", 10000],
    ["1.5k", 1500],
    ["1,5k", 1500],
    ["1.1k", 1100],
    ["2 k", 2000],
    ["1m", 1000000],
    ["2.25M", 2250000],
    ["10,000", 10000],
    ["10.000", 10000],
    ["10 000", 10000],
    ["1,000,000", 1000000],
    ["1,500k", 1500000],
  ])("reads %j as %d", (text, amount) => {
    expect(parseAmount(text)).toBe(amount);
  });

  it.each([
    ["1.", 1],
    ["10,", 10],
    ["10,0", 100],
  ])("reads the half-typed %j as %d", (text, amount) => {
    expect(parseAmount(text)).toBe(amount);
  });

  it.each(["k", "-5", "abc", "5x", "5km", ".5k", "1e5", "Infinity"])(
    "rejects %j",
    (text) => {
      expect(parseAmount(text)).toBeNull();
    },
  );

  it("caps at the largest amount the database stores", () => {
    expect(parseAmount("99999999999")).toBe(MAX_ITEM_AMOUNT);
    expect(parseAmount("9999999m")).toBe(MAX_ITEM_AMOUNT);
  });
});

describe("toItemAmount", () => {
  it.each([
    [2.5, 3],
    [-1, 0],
    [1e10, MAX_ITEM_AMOUNT],
  ])("turns %d into %d", (value, amount) => {
    expect(toItemAmount(value)).toBe(amount);
  });
});
