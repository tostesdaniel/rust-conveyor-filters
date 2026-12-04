import * as Sentry from "@sentry/nextjs";

import { SENTRY_TUNNEL_PATH } from "@/lib/sentry";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  environment: process.env.NEXT_PUBLIC_DEPLOY_ENV || "local",
  release: process.env.NEXT_PUBLIC_COMMIT_SHA || undefined,
  tunnel: { path: SENTRY_TUNNEL_PATH },
  denyUrls: [/^chrome-extension:\/\//i, /^moz-extension:\/\//i],
});
