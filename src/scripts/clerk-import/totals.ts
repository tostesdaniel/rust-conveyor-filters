import type { UserImportPlan } from "./plan";

export type ImportTotals = {
  users: number;
  googleWithoutDiscord: number;
  withDiscord: number;
  passwordOnly: number;
  emailCodeOnly: number;
  subscribers: number;
  donators: number;
  legacyDonators: number;
  serverBoosters: number;
  adFree: number;
  verifiedBadges: number;
  paynowCustomers: number;
};

const LABELS: [keyof ImportTotals, string][] = [
  ["users", "Users"],
  ["googleWithoutDiscord", "  Google without Discord"],
  ["withDiscord", "  With Discord"],
  ["passwordOnly", "  Password only"],
  ["emailCodeOnly", "  Email code only"],
  ["subscribers", "Subscribers"],
  ["donators", "Donators"],
  ["legacyDonators", "Legacy donators"],
  ["serverBoosters", "Server boosters"],
  ["adFree", "Ad-free"],
  ["verifiedBadges", "Verified badges"],
  ["paynowCustomers", "PayNow customers"],
];

const SIGN_IN_PATH_TOTAL = {
  google: "googleWithoutDiscord",
  discord: "withDiscord",
  password: "passwordOnly",
  "email-code": "emailCodeOnly",
} as const;

export function emptyTotals(): ImportTotals {
  return Object.fromEntries(LABELS.map(([key]) => [key, 0])) as ImportTotals;
}

export function addToTotals(totals: ImportTotals, plan: UserImportPlan) {
  const { user } = plan;
  totals.users++;
  totals[SIGN_IN_PATH_TOTAL[plan.signInPath]]++;
  if (user.isSubscriber) totals.subscribers++;
  if (user.isDonator) totals.donators++;
  if (user.isLegacyDonator) totals.legacyDonators++;
  if (user.isServerBooster) totals.serverBoosters++;
  if (user.isAdFree) totals.adFree++;
  if (user.verifiedType) totals.verifiedBadges++;
  if (plan.isPaynowCustomer) totals.paynowCustomers++;
}

export function formatTotals(totals: ImportTotals) {
  return formatTable(
    LABELS.map(([key, label]) => [label, totals[key].toLocaleString("en-US")]),
  );
}

export function formatTable(rows: [string, string][]) {
  const width = Math.max(...rows.map(([l, v]) => l.length + v.length)) + 2;
  return rows
    .map(([label, value]) => label + value.padStart(width - label.length))
    .join("\n");
}
