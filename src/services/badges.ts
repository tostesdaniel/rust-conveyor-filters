import { setEntitlements } from "@/services/users";

import { BadgeType } from "@/types/badges";

export async function setSubscriberStatus(
  userId: string,
  isSubscriber: boolean,
) {
  await setEntitlements(userId, { isSubscriber });
}

export async function setContentCreatorStatus(userId: string) {
  await setEntitlements(userId, { verifiedType: BadgeType.CONTENT_CREATOR });
}
