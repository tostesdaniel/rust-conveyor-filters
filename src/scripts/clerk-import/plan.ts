import {
  BadgeType,
  type Entitlements,
  type VerifiedType,
} from "@/types/badges";

type ClerkVerification = { status: string } | null;

export type ClerkExternalAccount = {
  provider: string;
  provider_user_id: string;
  username: string | null;
  email_address: string;
  first_name: string;
  last_name: string;
  image_url?: string;
  verification: ClerkVerification;
};

export type ClerkUserRecord = {
  id: string;
  username: string | null;
  created_at: number;
  updated_at: number;
  password_enabled: boolean;
  banned: boolean;
  first_name: string | null;
  last_name: string | null;
  image_url: string;
  primary_email_address_id: string | null;
  email_addresses: {
    id: string;
    email_address: string;
    verification: ClerkVerification;
  }[];
  external_accounts: ClerkExternalAccount[];
  public_metadata: Record<string, unknown> | null;
  unsafe_metadata?: Record<string, unknown> | null;
};

export type SignInPath = "discord" | "google" | "password" | "email-code";

export type ImportedUser = Entitlements & {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  username: string | null;
  banned: boolean;
  createdAt: Date;
  updatedAt: Date;
  seenTours: string[];
};

export type ImportedAccount = {
  providerId: string;
  accountId: string;
  userId: string;
  /** The Discord username; Google names are never kept. */
  name: string | null;
};

export type UserImportPlan = {
  user: ImportedUser;
  accounts: ImportedAccount[];
  signInPath: SignInPath;
  isPaynowCustomer: boolean;
};

const VERIFIED_TYPES: readonly string[] = [
  BadgeType.OFFICIAL,
  BadgeType.CONTENT_CREATOR,
  BadgeType.CONTRIBUTOR,
];

const IMPORTED_PROVIDERS = ["discord", "google"];
const FALLBACK_DISPLAY_NAME = "player";

export function planUserImport(record: ClerkUserRecord): UserImportPlan {
  const accounts = record.external_accounts
    .filter(
      (account) =>
        account.verification === null ||
        account.verification.status === "verified",
    )
    .map((account) => ({
      providerId: account.provider.replace(/^oauth_/, ""),
      accountId: account.provider_user_id,
      userId: record.id,
      source: account,
    }))
    .filter((account) => IMPORTED_PROVIDERS.includes(account.providerId));
  const discord = accounts.find(
    (account) => account.providerId === "discord",
  )?.source;
  const primaryEmail = record.email_addresses.find(
    (address) => address.id === record.primary_email_address_id,
  );
  const meta = record.public_metadata ?? {};

  return {
    user: {
      id: record.id,
      name: discord?.username || record.username || FALLBACK_DISPLAY_NAME,
      email: primaryEmail?.email_address ?? placeholderEmail(record.id),
      emailVerified: primaryEmail?.verification?.status === "verified",
      image: discordAvatarOf(discord?.image_url),
      username: record.username,
      banned: record.banned,
      createdAt: new Date(record.created_at),
      updatedAt: new Date(record.updated_at),
      isSubscriber: meta.isSubscriber === true,
      isDonator: meta.isDonator === true,
      isLegacyDonator: meta.isLegacyDonator === true,
      isServerBooster: meta.isServerBooster === true,
      isAdFree: meta.isAdFree === true,
      verifiedType: VERIFIED_TYPES.includes(meta.verifiedType as string)
        ? (meta.verifiedType as VerifiedType)
        : null,
      seenTours: seenToursOf(record.unsafe_metadata),
    },
    accounts: accounts.map(({ providerId, accountId, userId, source }) => ({
      providerId,
      accountId,
      userId,
      name: providerId === "discord" ? source.username || null : null,
    })),
    signInPath: signInPathOf(
      accounts.map((account) => account.providerId),
      record.password_enabled,
    ),
    isPaynowCustomer: typeof meta.paynowCustomerId === "string",
  };
}

// img.clerk.com links die with the Clerk instance, so keep the Discord URL inside.
function discordAvatarOf(imageUrl: string | undefined): string | null {
  if (!imageUrl) return null;
  const prefix = "https://img.clerk.com/";
  let source: unknown = imageUrl;
  if (imageUrl.startsWith(prefix)) {
    try {
      const payload = Buffer.from(imageUrl.slice(prefix.length), "base64url");
      source = JSON.parse(payload.toString("utf8")).src;
    } catch {
      return null;
    }
  }
  return typeof source === "string" &&
    source.startsWith("https://cdn.discordapp.com/")
    ? source
    : null;
}

function seenToursOf(metadata: Record<string, unknown> | null | undefined) {
  const tours = metadata?.seenTours;
  return Array.isArray(tours)
    ? tours.filter((tour): tour is string => typeof tour === "string")
    : [];
}

/** Address for a user Clerk holds no email for; never verified, never sent to. */
export function placeholderEmail(clerkUserId: string) {
  return `${clerkUserId.toLowerCase()}@clerk.placeholder.invalid`;
}

function signInPathOf(providers: string[], hasPassword: boolean): SignInPath {
  if (providers.includes("discord")) return "discord";
  if (providers.includes("google")) return "google";
  return hasPassword ? "password" : "email-code";
}
