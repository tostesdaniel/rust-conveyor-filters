import "server-only";

import { unstable_cache } from "next/cache";
import { db } from "@/db";
import { createClerkClient } from "@clerk/backend";

import { filterItems, filters } from "@/db/schema";

export interface HeroStat {
  name: string;
  value: number;
  icon: "users" | "box" | "boxes";
}

async function loadHeroStats(): Promise<HeroStat[]> {
  // clerkClient() reads request headers, which unstable_cache doesn't allow.
  const client = createClerkClient({
    secretKey: process.env.CLERK_SECRET_KEY,
  });
  const [userCount, filterCount, filterItemsCount] = await Promise.all([
    client.users.getCount(),
    db.$count(filters),
    db.$count(filterItems),
  ]);

  return [
    {
      name: "Bases automated",
      value: userCount,
      icon: "users",
    },
    {
      name: "Filters created",
      value: filterCount,
      icon: "box",
    },
    {
      name: "Items automatically sorted",
      value: filterItemsCount,
      icon: "boxes",
    },
  ];
}

export const getHeroStats = unstable_cache(loadHeroStats, ["hero-stats"], {
  revalidate: 60 * 60,
});
