import { readHostConfig } from "@/auth/host";
import { db } from "@/db";
import { syncItemSnapshot } from "@/db/item-sync";
import { runMigrations } from "@/db/migrate";
import { startAiCategorizeCron } from "@/server/crons/ai-categorize";
import { startRevokeExpiredSubscriptionsCron } from "@/server/crons/revoke-expired-subscriptions";
import { startSyncServerBoostersCron } from "@/server/crons/sync-server-boosters";
import { postPendingItemUpdates } from "@/services/item-update-announcer";
import * as Sentry from "@sentry/nextjs";

import { deployEnv } from "@/lib/deploy-env";

if (process.env.NODE_ENV === "production") {
  try {
    await runMigrations();
  } catch (err) {
    console.error("db: migration failed", err);
    Sentry.captureException(err, { tags: { boot: "migration" } });
    await Sentry.flush(2000);
    process.exit(1);
  }
}

// Awaited so the first request already sees this build's catalogue. A failed
// sync leaves last build's items up rather than taking the site down, and the
// next boot tries again.
try {
  const result = await syncItemSnapshot(db);
  if (result) {
    console.log(
      `items: synced game build ${result.manifestId} (${result.inserted} new, ` +
        `${result.updated} changed, ${result.retired} retired, ` +
        `${result.repointed} filter items repointed, ${result.dropped} duplicates dropped)`,
    );
  }
} catch (err) {
  console.error("items: snapshot sync failed", err);
  Sentry.captureException(err, { tags: { boot: "item-sync" } });
}

try {
  await postPendingItemUpdates(db);
} catch (err) {
  console.error("items: announcement failed", err);
  Sentry.captureException(err, { tags: { boot: "item-announcement" } });
}

// Admin host shares the database, so only the public host runs crons.
if (deployEnv !== "preview" && readHostConfig(process.env).kind === "public") {
  startRevokeExpiredSubscriptionsCron();
  startSyncServerBoostersCron();
  startAiCategorizeCron();
}
