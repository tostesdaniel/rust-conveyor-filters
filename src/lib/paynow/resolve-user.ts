type Metadata = Record<string, string>;

export type WebhookUserSources = {
  paynowCustomerId?: string | null;
  customerRowUserId: string | null;
  checkoutMetadata?: Metadata;
  customerMetadata?: Metadata;
  subscriptionRowUserId: string | null;
};

function metadataUserId(metadata: Metadata | undefined): string | null {
  return metadata?.userId ?? metadata?.clerkUserId ?? null;
}

// The paynow_customers row beats metadata, since a buyer can set metadata to badge someone else.
export function resolveWebhookUserId(
  sources: WebhookUserSources,
): string | null {
  const fromMetadata =
    metadataUserId(sources.checkoutMetadata) ??
    metadataUserId(sources.customerMetadata);

  if (sources.customerRowUserId) {
    if (fromMetadata && fromMetadata !== sources.customerRowUserId) {
      console.warn(
        `PayNow: metadata user ${fromMetadata} disagrees with paynow_customers ${sources.customerRowUserId} for customer ${sources.paynowCustomerId}, trusting the table`,
      );
    }
    return sources.customerRowUserId;
  }

  return fromMetadata ?? sources.subscriptionRowUserId;
}
