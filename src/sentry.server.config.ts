import * as Sentry from "@sentry/nextjs";

import { deployEnv } from "@/lib/deploy-env";

const dsn = process.env.SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  environment: deployEnv,
  release: process.env.NEXT_PUBLIC_COMMIT_SHA || undefined,
});
