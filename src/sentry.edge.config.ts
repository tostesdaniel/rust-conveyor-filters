import * as Sentry from "@sentry/nextjs";

const dsn = process.env.SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  environment: process.env.DEPLOY_ENV || "local",
  release: process.env.NEXT_PUBLIC_COMMIT_SHA || undefined,
});
