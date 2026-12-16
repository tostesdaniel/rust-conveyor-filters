import "./instrument";

import { databaseBoosterUserSource } from "@/data/boosters";
import { syncServerBooster } from "@/services/server-boosters";
import * as Sentry from "@sentry/node";
import { Client, Events, GatewayIntentBits, Partials } from "discord.js";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { DISCORD_GUILD_ID } from "@/config/constants";
import * as schema from "@/db/schema";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

const discordToken = requireEnv("DISCORD_TOKEN");
const pool = new Pool({
  connectionString: requireEnv("DATABASE_URL"),
  max: 2,
});
pool.on("error", (error) => {
  console.error("bot: idle database connection failed", error);
});
const users = databaseBoosterUserSource(drizzle({ client: pool, schema }));

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
  // Leaves for members missing from the cache only arrive as partials.
  partials: [Partials.GuildMember],
});

async function onBoostChange(discordUserId: string, isBoosting: boolean) {
  try {
    await syncServerBooster(users, discordUserId, isBoosting);
  } catch (error) {
    // The site's hourly sync retries this, so a failure here only costs time.
    console.error(`bot: booster sync failed for ${discordUserId}`, error);
    Sentry.captureException(error, { tags: { discordUserId } });
  }
}

client.once(Events.ClientReady, async (ready) => {
  // Filling the cache up front is what gives GuildMemberUpdate a real
  // oldMember to diff premiumSince against.
  const guild = await ready.guilds.fetch(DISCORD_GUILD_ID);
  await guild.members.fetch();
  console.log(
    `bot: ready as ${ready.user.tag}, cached ${guild.members.cache.size} members`,
  );
});

client.on(Events.Error, (error) => {
  console.error("bot: client error", error);
  Sentry.captureException(error);
});

client.on(Events.GuildMemberUpdate, (oldMember, newMember) => {
  if (newMember.guild.id !== DISCORD_GUILD_ID) return;
  if (
    !oldMember.partial &&
    oldMember.premiumSinceTimestamp === newMember.premiumSinceTimestamp
  ) {
    return;
  }
  void onBoostChange(newMember.id, newMember.premiumSince !== null);
});

client.on(Events.GuildMemberRemove, (member) => {
  if (member.guild.id !== DISCORD_GUILD_ID) return;
  void onBoostChange(member.id, false);
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    void Promise.allSettled([client.destroy(), pool.end()])
      .then(() => Sentry.flush(2000))
      .finally(() => process.exit(0));
  });
}

try {
  await client.login(discordToken);
} catch (error) {
  console.error("bot: login failed", error);
  Sentry.captureException(error);
  await Sentry.flush(2000);
  process.exit(1);
}
