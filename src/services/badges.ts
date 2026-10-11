import { setEntitlements } from "@/server/users";

import { BadgeType } from "@/types/badges";

export async function setDonatorStatus(userId: string, isDonator: boolean) {
  await setEntitlements(userId, { isDonator });
}

export async function setSubscriberStatus(
  userId: string,
  isSubscriber: boolean,
) {
  await setEntitlements(userId, { isSubscriber });
}

export async function setContentCreatorStatus(userId: string) {
  await setEntitlements(userId, { verifiedType: BadgeType.CONTENT_CREATOR });
}
