import * as Sentry from "@sentry/node";

import { deployEnv } from "@/lib/deploy-env";

const dsn = process.env.SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  environment: deployEnv,
  release: process.env.COMMIT_SHA || undefined,
  integrations: [Sentry.onUnhandledRejectionIntegration({ mode: "strict" })],
});
