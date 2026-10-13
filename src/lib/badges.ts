import {
  BadgeType,
  type Entitlements,
  type VerifiedType,
} from "@/types/badges";

type EntitlementColumns = {
  [K in Exclude<keyof Entitlements, "verifiedType">]?: boolean | null;
} & { verifiedType?: string | null };

export function entitlementsOf(user: EntitlementColumns): Entitlements {
  return {
    verifiedType: (user.verifiedType as VerifiedType | null) ?? null,
    isSubscriber: !!user.isSubscriber,
    isDonator: !!user.isDonator,
    isLegacyDonator: !!user.isLegacyDonator,
    isServerBooster: !!user.isServerBooster,
    isAdFree: !!user.isAdFree,
  };
}

export function badgesFor(entitlements: Entitlements): BadgeType[] {
  const badges: BadgeType[] = [];
  if (entitlements.verifiedType) {
    badges.push(entitlements.verifiedType);
  }
  if (entitlements.isSubscriber) {
    badges.push(BadgeType.SUPPORTER);
  } else if (entitlements.isDonator || entitlements.isLegacyDonator) {
    badges.push(BadgeType.DONATOR);
  }
  if (entitlements.isServerBooster) {
    badges.push(BadgeType.SERVER_BOOSTER);
  }
  return badges;
}
