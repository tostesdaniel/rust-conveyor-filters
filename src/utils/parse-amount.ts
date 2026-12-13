import { MAX_ITEM_AMOUNT } from "@/config/constants";

const MULTIPLIERS: Record<string, number> = { "": 1, k: 1_000, m: 1_000_000 };

/** Reads amounts like "5000", "10,000", "5k" or "1.5m". Null when the text isn't an amount. */
export function parseAmount(text: string): number | null {
  const compact = text.replace(/\s/g, "").toLowerCase();
  if (compact === "") return 0;

  const match = /^(\d[\d.,]*)([km]?)$/.exec(compact);
  if (!match) return null;

  const [, digits, suffix] = match;
  const amount =
    Number.parseFloat(normalizeSeparators(digits, suffix !== "")) *
    MULTIPLIERS[suffix];

  return toItemAmount(amount);
}

export function toItemAmount(value: number) {
  return Math.min(Math.max(Math.round(value), 0), MAX_ITEM_AMOUNT);
}

function normalizeSeparators(digits: string, hasSuffix: boolean) {
  if (/^\d{1,3}(,\d{3})+(\.\d*)?$/.test(digits)) {
    return digits.replaceAll(",", "");
  }
  if (hasSuffix) return digits.replace(",", ".");
  if (/^\d{1,3}(\.\d{3})+$/.test(digits)) return digits.replaceAll(".", "");
  return digits.replaceAll(",", "");
}
