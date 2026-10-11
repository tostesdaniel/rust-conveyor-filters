export enum BadgeType {
  CONTENT_CREATOR = "content_creator",
  DONATOR = "donator",
  OFFICIAL = "official",
  CONTRIBUTOR = "contributor",
  SUPPORTER = "supporter",
  SERVER_BOOSTER = "server_booster",
}

export type VerifiedType =
  | BadgeType.OFFICIAL
  | BadgeType.CONTENT_CREATOR
  | BadgeType.CONTRIBUTOR;

export type Entitlements = {
  verifiedType: VerifiedType | null;
  isSubscriber: boolean;
  isDonator: boolean;
  isLegacyDonator: boolean;
  isServerBooster: boolean;
  isAdFree: boolean;
};

export interface UserBadge {
  verifiedType?: BadgeType.OFFICIAL | BadgeType.CONTENT_CREATOR;
  isDonator?: boolean;
  isSubscriber?: boolean;
  isServerBooster?: boolean;
}
