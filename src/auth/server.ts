import "server-only";

import { db } from "@/db";
import { drizzleAdapter } from "better-auth/adapters/drizzle";

import { account, session, user, verification } from "@/db/schema";

import { createAuth } from "./create-auth";
import { emailSenderFromEnv } from "./email/sender";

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
});
