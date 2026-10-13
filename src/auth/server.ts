import "server-only";

import { db } from "@/db";
import { deleteOwnedData } from "@/server/users/account-deletion";
import { drizzleAdapter } from "better-auth/adapters/drizzle";

import { account, session, user, verification } from "@/db/schema";

import { createAuth } from "./create-auth";
import { emailSenderFromEnv } from "./email/sender";
import { readHostConfig } from "./host";

const host = readHostConfig(process.env);

export const auth = createAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user, session, account, verification },
  }),
  fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
  baseURL: process.env.BETTER_AUTH_URL!,
  secret: process.env.BETTER_AUTH_SECRET!,
  steamApiKey: process.env.STEAM_API_KEY!,
  emailSender: emailSenderFromEnv(),
  adminHost:
    host.kind === "admin" ? { adminUserIds: host.adminUserIds } : undefined,
  discord: oauthApp(
    process.env.DISCORD_CLIENT_ID,
    process.env.DISCORD_CLIENT_SECRET,
  ),
  google: oauthApp(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
  ),
  onUserCountChange: async () => {
    const { updateUserCountChannel } = await import("@/services/discord-bot");
    await updateUserCountChannel();
  },
  onEmailVerified: async (verified) => {
    const { creditEarlierDonations } = await import(
      "@/services/donations/donors"
    );
    await creditEarlierDonations(db, verified);
  },
  deleteOwnedData: (userId) => deleteOwnedData(db, userId),
});

function oauthApp(clientId?: string, clientSecret?: string) {
  return clientId && clientSecret ? { clientId, clientSecret } : undefined;
}
