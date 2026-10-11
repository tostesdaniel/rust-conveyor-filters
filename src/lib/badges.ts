import { BadgeType, type Entitlements } from "@/types/badges";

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
